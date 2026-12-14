use app::domain::identity::Role;
use app::models::{Company, Tenant, User};
use laravel::model::update;
use laravel::testing::prelude::*;

fn assert_no_secrets_or_traces(context: &str, body: &str, secret_values: &[&str]) {
    let forbidden_markers = [
        "password",
        "remember_token",
        "$2b$",
        "$2y$",
        "$2a$",
        "panicked at",
        "stack backtrace",
        "RUST_BACKTRACE",
        "src/http/",
        "src/actions/",
        "sqlx::",
        "sqlite_master",
    ];

    for marker in forbidden_markers {
        assert!(
            !body.contains(marker),
            "{context}: response body leaked forbidden marker `{marker}`"
        );
    }

    for secret in secret_values {
        if !secret.is_empty() {
            assert!(!body.contains(secret), "{context}: response body leaked secret value");
        }
    }
}

#[laravel::test]
async fn redteam_idor_cross_tenant_probes_enforce_404_for_admins_and_403_for_non_admins(
    app: Application,
) -> laravel::Result<()> {
    let tenant_a = Tenant::factory().create().await?;
    let tenant_b = Tenant::factory().create().await?;

    let admin_a = User::factory().for_tenant(&tenant_a).admin().create().await?;
    let planner_a = User::factory().for_tenant(&tenant_a).planner().create().await?;
    let cleaner_a = User::factory().for_tenant(&tenant_a).cleaner().create().await?;
    let client_a = User::factory().for_tenant(&tenant_a).client_contact().create().await?;

    let _admin_b = User::factory().for_tenant(&tenant_b).admin().create().await?;
    let planner_b = User::factory().for_tenant(&tenant_b).planner().create().await?;
    let _company_b1 = Company::factory().for_tenant(&tenant_b).create().await?;
    let company_b2 = Company::factory().for_tenant(&tenant_b).create().await?;

    // Cross-tenant probes by TenantAdmin must always return 404 (web & JSON) to avoid ID enumeration.
    let company_show = format!("/companies/{}", company_b2.id);
    let company_archive = format!("/companies/{}/archives", company_b2.id);
    let team_show = format!("/team/{}", planner_b.id);
    let team_deactivate = format!("/team/{}/deactivations", planner_b.id);

    for path in [&company_show, &team_show] {
        app.get(path).acting_as(&admin_a).await.assert_not_found();
        app.get(path)
            .acting_as(&admin_a)
            .header("accept", "application/json")
            .await
            .assert_not_found();
    }

    for path in [&company_archive, &team_deactivate] {
        app.post(path).acting_as(&admin_a).await.assert_not_found();
        app.post(path)
            .acting_as(&admin_a)
            .header("accept", "application/json")
            .await
            .assert_not_found();
    }

    // Cross-tenant probes by non-admin roles must always return 403 (web & JSON).
    for actor in [&planner_a, &cleaner_a, &client_a] {
        for path in [&company_show, &team_show] {
            app.get(path).acting_as(actor).await.assert_forbidden();
            app.get(path)
                .acting_as(actor)
                .header("accept", "application/json")
                .await
                .assert_forbidden();
        }

        for path in [&company_archive, &team_deactivate] {
            app.post(path).acting_as(actor).await.assert_forbidden();
            app.post(path)
                .acting_as(actor)
                .header("accept", "application/json")
                .await
                .assert_forbidden();
        }
    }

    // Target tenant B rows must remain completely unchanged.
    let reloaded_company = Company::find_or_fail(company_b2.id).await?;
    assert_eq!(reloaded_company.tenant_id, tenant_b.id);
    assert_eq!(reloaded_company.name, company_b2.name);
    assert!(reloaded_company.is_active());

    let reloaded_user = User::find_or_fail(planner_b.id).await?;
    assert_eq!(reloaded_user.tenant_id, tenant_b.id);
    assert_eq!(reloaded_user.email, planner_b.email);
    assert!(reloaded_user.is_active());

    Ok(())
}

#[laravel::test]
async fn redteam_forged_tenant_id_injection_is_ignored_on_companies_team_and_register(
    app: Application,
) -> laravel::Result<()> {
    let tenant_a = Tenant::factory().create().await?;
    let tenant_b = Tenant::factory().create().await?;
    let admin_a = User::factory().for_tenant(&tenant_a).admin().create().await?;
    let _company_b = Company::factory().for_tenant(&tenant_b).create().await?;
    let _admin_b = User::factory().for_tenant(&tenant_b).admin().create().await?;

    let initial_b_companies = Company::query()
        .filter(Company::tenant_id.eq(tenant_b.id))
        .count()
        .await?;
    let initial_b_users = User::query().filter(User::tenant_id.eq(tenant_b.id)).count().await?;

    let forged_tenant_id = tenant_b.id.to_string();

    // 1. Forged tenant_id on POST /companies (form & JSON)
    app.post("/companies")
        .from("/companies")
        .acting_as(&admin_a)
        .form([
            ("name", "Injectie Poging 1 B.V."),
            ("kvk_number", "23456789"),
            ("btw_id", "NL234567890B01"),
            ("iban", "NL91ABNA0417164300"),
            ("default_payment_term_days", "21"),
            ("tenant_id", forged_tenant_id.as_str()),
        ])
        .await
        .assert_redirect();

    app.post("/companies")
        .acting_as(&admin_a)
        .json(json!({
            "name": "Injectie Poging 2 B.V.",
            "kvk_number": "34567890",
            "btw_id": "NL345678901B01",
            "iban": "NL91ABNA0417164300",
            "default_payment_term_days": 30,
            "tenant_id": tenant_b.id
        }))
        .await
        .assert_redirect();

    for kvk in ["23456789", "34567890"] {
        let company = Company::query()
            .filter(Company::kvk_number.eq(kvk))
            .first_or_fail()
            .await?;
        assert_eq!(company.tenant_id, tenant_a.id);
        assert!(company.is_active());
    }

    // 2. Forged tenant_id on POST /team (form & JSON)
    app.post("/team")
        .from("/team")
        .acting_as(&admin_a)
        .form([
            ("name", "Injectie Gebruiker 1"),
            ("email", "inject1@schoon.nl"),
            ("role", "planner"),
            ("password", "SterkWachtwoord123!"),
            ("tenant_id", forged_tenant_id.as_str()),
        ])
        .await
        .assert_redirect();

    app.post("/team")
        .acting_as(&admin_a)
        .json(json!({
            "name": "Injectie Gebruiker 2",
            "email": "inject2@schoon.nl",
            "role": "cleaner",
            "password": "SterkWachtwoord123!",
            "tenant_id": tenant_b.id
        }))
        .await
        .assert_redirect();

    for email in ["inject1@schoon.nl", "inject2@schoon.nl"] {
        let user = User::query().filter(User::email.eq(email)).first_or_fail().await?;
        assert_eq!(user.tenant_id, tenant_a.id);
        assert!(user.is_active());
    }

    // 3. Forged tenant_id / role on POST /register must create a fresh Tenant and TenantAdmin.
    app.post("/register")
        .from("/register")
        .form([
            ("tenant_name", "Nieuwe Organisatie Groep"),
            ("company_name", "Nieuwe Organisatie B.V."),
            ("kvk_number", "45678901"),
            ("btw_id", "NL456789012B01"),
            ("iban", "NL91ABNA0417164300"),
            ("name", "Nieuwe Beheerder"),
            ("email", "nieuw-admin@schoon.nl"),
            ("password", "SterkWachtwoord123!"),
            ("password_confirmation", "SterkWachtwoord123!"),
            ("tenant_id", forged_tenant_id.as_str()),
            ("role", "cleaner"),
        ])
        .await
        .assert_redirect_to("/dashboard")
        .assert_authenticated();

    let registered_admin = User::query()
        .filter(User::email.eq("nieuw-admin@schoon.nl"))
        .first_or_fail()
        .await?;
    assert_ne!(registered_admin.tenant_id, tenant_b.id);
    assert_ne!(registered_admin.tenant_id, tenant_a.id);
    assert_eq!(registered_admin.role, Role::TenantAdmin);
    assert!(registered_admin.is_active());

    let registered_company = Company::query()
        .filter(Company::kvk_number.eq("45678901"))
        .first_or_fail()
        .await?;
    assert_eq!(registered_company.tenant_id, registered_admin.tenant_id);

    // Tenant B counts remain untouched.
    assert_eq!(
        Company::query()
            .filter(Company::tenant_id.eq(tenant_b.id))
            .count()
            .await?,
        initial_b_companies
    );
    assert_eq!(
        User::query().filter(User::tenant_id.eq(tenant_b.id)).count().await?,
        initial_b_users
    );

    Ok(())
}

#[laravel::test]
async fn redteam_nonexistent_huge_ids_and_invalid_roles_never_return_500(app: Application) -> laravel::Result<()> {
    let tenant = Tenant::factory().create().await?;
    let admin = User::factory().for_tenant(&tenant).admin().create().await?;

    for path in ["/companies/99999999", "/team/99999999"] {
        app.get(path).acting_as(&admin).await.assert_not_found();
        app.get(path)
            .acting_as(&admin)
            .header("accept", "application/json")
            .await
            .assert_not_found();
    }

    for path in ["/companies/99999999/archives", "/team/99999999/deactivations"] {
        app.post(path).acting_as(&admin).await.assert_not_found();
        app.post(path)
            .acting_as(&admin)
            .header("accept", "application/json")
            .await
            .assert_not_found();
    }

    // Attempting privilege escalation via an unknown role string must be rejected cleanly (never 500).
    let initial_users = User::query().count().await?;
    let invalid_role = app
        .post("/team")
        .acting_as(&admin)
        .json(json!({
            "name": "Escalatie Poging",
            "email": "superadmin@schoon.nl",
            "role": "superadmin",
            "password": "SterkWachtwoord123!"
        }))
        .await;
    assert!(
        invalid_role.status().is_client_error(),
        "expected 4xx for unknown role, got {}",
        invalid_role.status()
    );
    assert_eq!(User::query().count().await?, initial_users);

    Ok(())
}

#[laravel::test]
async fn redteam_replay_pre_deactivation_session_cookie_is_rejected_across_all_protected_routes(
    app: Application,
) -> laravel::Result<()> {
    let tenant = Tenant::factory().create().await?;
    let admin_actor = User::factory().for_tenant(&tenant).admin().create().await?;
    let target_admin = User::factory().for_tenant(&tenant).admin().create().await?;
    let _company = Company::factory().for_tenant(&tenant).create().await?;

    // Capture distinct pre-deactivation sessions for every protected route (web + JSON)
    // so each endpoint is probed with a genuinely active pre-deactivation cookie.
    let mut web_sessions = Vec::new();
    let mut json_sessions = Vec::new();
    for _ in 0..5 {
        let web_login = app
            .post("/login")
            .form([("email", target_admin.email.as_str()), ("password", "password")])
            .await;
        web_login.assert_redirect_to("/dashboard");
        web_sessions.push(web_login);

        let json_login = app
            .post("/login")
            .form([("email", target_admin.email.as_str()), ("password", "password")])
            .await;
        json_login.assert_redirect_to("/dashboard");
        json_sessions.push(json_login);
    }

    // Confirm cookie worked prior to deactivation.
    app.get("/dashboard")
        .with_cookies_from(&web_sessions[0])
        .await
        .assert_ok();

    let initial_companies = Company::query().count().await?;
    let initial_users = User::query().count().await?;

    // Deactivate target_admin.
    app.post(format!("/team/{}/deactivations", target_admin.id))
        .acting_as(&admin_actor)
        .await
        .assert_redirect();

    // Replay on GET /dashboard, GET /companies, GET /team.
    for (idx, path) in ["/dashboard", "/companies", "/team"].iter().enumerate() {
        app.get(*path)
            .with_cookies_from(&web_sessions[idx])
            .await
            .assert_redirect_to("/login")
            .assert_guest();

        app.get(*path)
            .with_cookies_from(&json_sessions[idx])
            .header("accept", "application/json")
            .await
            .assert_unauthorized();
    }

    // Replay on POST /companies (web + JSON) must reject and create zero companies.
    app.post("/companies")
        .with_cookies_from(&web_sessions[3])
        .form([
            ("name", "Replay Bedrijf Web B.V."),
            ("kvk_number", "55667788"),
            ("btw_id", "NL556677889B01"),
            ("iban", "NL91ABNA0417164300"),
        ])
        .await
        .assert_redirect_to("/login")
        .assert_guest();

    app.post("/companies")
        .with_cookies_from(&json_sessions[3])
        .json(json!({
            "name": "Replay Bedrijf JSON B.V.",
            "kvk_number": "66778899",
            "btw_id": "NL667788990B01",
            "iban": "NL91ABNA0417164300"
        }))
        .await
        .assert_unauthorized();

    // Replay on POST /team (web + JSON) must reject and create zero users.
    app.post("/team")
        .with_cookies_from(&web_sessions[4])
        .form([
            ("name", "Replay Gebruiker Web"),
            ("email", "replay-web@schoon.nl"),
            ("role", "tenant_admin"),
            ("password", "SterkWachtwoord123!"),
        ])
        .await
        .assert_redirect_to("/login")
        .assert_guest();

    app.post("/team")
        .with_cookies_from(&json_sessions[4])
        .json(json!({
            "name": "Replay Gebruiker JSON",
            "email": "replay-json@schoon.nl",
            "role": "tenant_admin",
            "password": "SterkWachtwoord123!"
        }))
        .await
        .assert_unauthorized();

    // Replaying an already-invalidated cookie a second time stays rejected.
    app.get("/dashboard")
        .with_cookies_from(&web_sessions[0])
        .await
        .assert_redirect_to("/login")
        .assert_guest();

    assert_eq!(Company::query().count().await?, initial_companies);
    assert_eq!(User::query().count().await?, initial_users);

    Ok(())
}

#[laravel::test]
async fn redteam_archived_tenant_immediately_blocks_login_and_existing_sessions(
    app: Application,
) -> laravel::Result<()> {
    let mut tenant = Tenant::factory().create().await?;
    let admin = User::factory().for_tenant(&tenant).admin().create().await?;
    let _company = Company::factory().for_tenant(&tenant).create().await?;

    let mut web_sessions = Vec::new();
    let mut json_sessions = Vec::new();
    for _ in 0..5 {
        let web_login = app
            .post("/login")
            .form([("email", admin.email.as_str()), ("password", "password")])
            .await;
        web_login.assert_redirect_to("/dashboard");
        web_sessions.push(web_login);

        let json_login = app
            .post("/login")
            .form([("email", admin.email.as_str()), ("password", "password")])
            .await;
        json_login.assert_redirect_to("/dashboard");
        json_sessions.push(json_login);
    }

    app.get("/dashboard")
        .with_cookies_from(&web_sessions[0])
        .await
        .assert_ok();

    let initial_companies = Company::query().count().await?;
    let initial_users = User::query().count().await?;

    // Archive the tenant directly.
    update!(tenant {
        archived_at: laravel::now(),
    })
    .await?;

    // New login attempts must be rejected immediately.
    app.post("/login")
        .from("/login")
        .form([("email", admin.email.as_str()), ("password", "password")])
        .await
        .assert_invalid(&["email"])
        .assert_guest();

    // Existing sessions must be rejected immediately on all protected routes.
    for (idx, path) in ["/dashboard", "/companies", "/team"].iter().enumerate() {
        app.get(*path)
            .with_cookies_from(&web_sessions[idx])
            .await
            .assert_redirect_to("/login")
            .assert_guest();

        app.get(*path)
            .with_cookies_from(&json_sessions[idx])
            .header("accept", "application/json")
            .await
            .assert_unauthorized();
    }

    app.post("/companies")
        .with_cookies_from(&web_sessions[3])
        .form([
            ("name", "Archief Tenant Bedrijf B.V."),
            ("kvk_number", "77889900"),
            ("btw_id", "NL778899001B01"),
            ("iban", "NL91ABNA0417164300"),
        ])
        .await
        .assert_redirect_to("/login")
        .assert_guest();

    app.post("/companies")
        .with_cookies_from(&json_sessions[3])
        .json(json!({
            "name": "Archief Tenant Bedrijf JSON B.V.",
            "kvk_number": "88990011",
            "btw_id": "NL889900112B01",
            "iban": "NL91ABNA0417164300"
        }))
        .await
        .assert_unauthorized();

    app.post("/team")
        .with_cookies_from(&web_sessions[4])
        .form([
            ("name", "Archief Tenant Gebruiker"),
            ("email", "archived-tenant@schoon.nl"),
            ("role", "cleaner"),
            ("password", "SterkWachtwoord123!"),
        ])
        .await
        .assert_redirect_to("/login")
        .assert_guest();

    app.post("/team")
        .with_cookies_from(&json_sessions[4])
        .json(json!({
            "name": "Archief Tenant Gebruiker JSON",
            "email": "archived-tenant-json@schoon.nl",
            "role": "cleaner",
            "password": "SterkWachtwoord123!"
        }))
        .await
        .assert_unauthorized();

    assert_eq!(Company::query().count().await?, initial_companies);
    assert_eq!(User::query().count().await?, initial_users);

    Ok(())
}

#[laravel::test]
async fn redteam_replay_pre_logout_session_cookie_after_logout_is_rejected(app: Application) -> laravel::Result<()> {
    let tenant = Tenant::factory().create().await?;
    let admin = User::factory().for_tenant(&tenant).admin().create().await?;
    let initial_companies = Company::query().count().await?;

    let login = app
        .post("/login")
        .form([("email", admin.email.as_str()), ("password", "password")])
        .await;
    login.assert_redirect_to("/dashboard").assert_authenticated_as(&admin);

    app.get("/dashboard").with_cookies_from(&login).await.assert_ok();

    let logout = app.post("/logout").with_cookies_from(&login).await;
    logout.assert_redirect_to("/login").assert_guest();

    // Replaying the pre-logout cookie (ignoring Set-Cookie from /logout) must fail server-side.
    app.get("/dashboard")
        .with_cookies_from(&login)
        .await
        .assert_redirect_to("/login")
        .assert_guest();

    app.get("/dashboard")
        .with_cookies_from(&login)
        .header("accept", "application/json")
        .await
        .assert_unauthorized();

    app.post("/companies")
        .with_cookies_from(&login)
        .form([
            ("name", "Post-Logout Replay B.V."),
            ("kvk_number", "99001122"),
            ("btw_id", "NL990011223B01"),
            ("iban", "NL91ABNA0417164300"),
        ])
        .await
        .assert_redirect_to("/login")
        .assert_guest();

    assert_eq!(Company::query().count().await?, initial_companies);

    Ok(())
}

#[laravel::test]
async fn redteam_rearchiving_and_redeactivating_are_idempotent_and_preserve_last_active_guards(
    app: Application,
) -> laravel::Result<()> {
    let tenant = Tenant::factory().create().await?;
    let admin_1 = User::factory().for_tenant(&tenant).admin().create().await?;
    let admin_2 = User::factory().for_tenant(&tenant).admin().create().await?;
    let company_1 = Company::factory().for_tenant(&tenant).create().await?;
    let company_2 = Company::factory().for_tenant(&tenant).create().await?;

    // Archive company_2, then replay archive on company_2 again.
    app.post(format!("/companies/{}/archives", company_2.id))
        .from("/companies")
        .acting_as(&admin_1)
        .await
        .assert_redirect();

    let first_archived_at = Company::find_or_fail(company_2.id).await?.archived_at;
    assert!(first_archived_at.is_some());

    app.post(format!("/companies/{}/archives", company_2.id))
        .from("/companies")
        .acting_as(&admin_1)
        .await
        .assert_redirect();

    let second_archived_at = Company::find_or_fail(company_2.id).await?.archived_at;
    assert_eq!(second_archived_at, first_archived_at);

    let active_companies = Company::query()
        .filter(Company::tenant_id.eq(tenant.id) & Company::archived_at.is_null())
        .count()
        .await?;
    assert_eq!(active_companies, 1);

    // Last-active-company guard must still block archiving company_1.
    app.post(format!("/companies/{}/archives", company_1.id))
        .from("/companies")
        .acting_as(&admin_1)
        .await
        .assert_invalid(&["company"])
        .assert_invalid_messages(&[("company", "bedrijf")]);
    assert!(Company::find_or_fail(company_1.id).await?.is_active());

    // Deactivate admin_2, then replay deactivate on admin_2 again.
    app.post(format!("/team/{}/deactivations", admin_2.id))
        .from("/team")
        .acting_as(&admin_1)
        .await
        .assert_redirect();

    let first_deactivated_at = User::find_or_fail(admin_2.id).await?.deactivated_at;
    assert!(first_deactivated_at.is_some());

    app.post(format!("/team/{}/deactivations", admin_2.id))
        .from("/team")
        .acting_as(&admin_1)
        .await
        .assert_redirect();

    let second_deactivated_at = User::find_or_fail(admin_2.id).await?.deactivated_at;
    assert_eq!(second_deactivated_at, first_deactivated_at);

    let active_admins = User::query()
        .filter(User::tenant_id.eq(tenant.id) & User::role.eq(Role::TenantAdmin) & User::deactivated_at.is_null())
        .count()
        .await?;
    assert_eq!(active_admins, 1);

    // Last-active-admin guard must still block deactivating admin_1.
    app.post(format!("/team/{}/deactivations", admin_1.id))
        .from("/team")
        .acting_as(&admin_1)
        .await
        .assert_invalid(&["user"])
        .assert_invalid_messages(&[("user", "beheerder")]);
    assert!(User::find_or_fail(admin_1.id).await?.is_active());

    Ok(())
}

#[laravel::test]
async fn redteam_sensitive_secrets_and_internal_traces_never_leak_in_html_json_or_error_responses(
    app: Application,
) -> laravel::Result<()> {
    let tenant_a = Tenant::factory().create().await?;
    let tenant_b = Tenant::factory().create().await?;
    let admin_a = User::factory().for_tenant(&tenant_a).admin().create().await?;
    let cleaner_a = User::factory().for_tenant(&tenant_a).cleaner().create().await?;
    let company_a = Company::factory().for_tenant(&tenant_a).create().await?;
    let company_b = Company::factory().for_tenant(&tenant_b).create().await?;
    let cleaner_b = User::factory().for_tenant(&tenant_b).cleaner().create().await?;

    // Log in with remember=1 so a real remember_token is persisted in SQLite.
    let remembered_login = app
        .post("/login")
        .form([
            ("email", admin_a.email.as_str()),
            ("password", "password"),
            ("remember", "1"),
        ])
        .await;
    remembered_login.assert_redirect_to("/dashboard");

    let admin_reloaded = User::find_or_fail(admin_a.id).await?;
    let cleaner_reloaded = User::find_or_fail(cleaner_a.id).await?;

    let admin_hash = admin_reloaded.password.as_str().to_owned();
    let cleaner_hash = cleaner_reloaded.password.as_str().to_owned();
    let remember_token = admin_reloaded
        .remember_token
        .as_ref()
        .map(|token| token.as_str().to_owned())
        .unwrap_or_default();

    assert!(!admin_hash.is_empty(), "expected persisted password hash for admin");
    assert!(!cleaner_hash.is_empty(), "expected persisted password hash for cleaner");
    assert!(
        !remember_token.is_empty(),
        "expected persisted remember_token after login with remember=1"
    );

    let secrets = [admin_hash.as_str(), cleaner_hash.as_str(), remember_token.as_str()];

    let company_a_path = format!("/companies/{}", company_a.id);
    let team_cleaner_path = format!("/team/{}", cleaner_a.id);

    for path in [
        "/dashboard",
        "/companies",
        company_a_path.as_str(),
        "/team",
        team_cleaner_path.as_str(),
    ] {
        let html_response = app.get(path).with_cookies_from(&remembered_login).await;
        html_response.assert_ok();
        assert_no_secrets_or_traces(&format!("HTML GET {path}"), &html_response.text(), &secrets);

        let inertia_version = html_response.assert_inertia().page().version.clone();
        let inertia_response = app
            .get(path)
            .with_cookies_from(&remembered_login)
            .header("x-inertia", "true")
            .header("x-inertia-version", inertia_version.as_str())
            .header("accept", "application/json")
            .await;
        inertia_response.assert_ok();
        let inertia_body = inertia_response.text();
        assert!(
            inertia_body.contains("\"component\""),
            "JSON/Inertia GET {path}: expected Inertia JSON payload"
        );
        assert_no_secrets_or_traces(&format!("JSON/Inertia GET {path}"), &inertia_body, &secrets);
    }

    // 403 responses (HTML + JSON) must not leak secrets or internal stack traces.
    for path in ["/companies", "/team"] {
        let html_403 = app.get(path).acting_as(&cleaner_a).await;
        html_403.assert_forbidden();
        assert_no_secrets_or_traces(&format!("HTML 403 GET {path}"), &html_403.text(), &secrets);

        let json_403 = app
            .get(path)
            .acting_as(&cleaner_a)
            .header("accept", "application/json")
            .await;
        json_403.assert_forbidden();
        assert_no_secrets_or_traces(&format!("JSON 403 GET {path}"), &json_403.text(), &secrets);
    }

    // 404 responses (cross-tenant + non-existent, HTML + JSON) must not leak secrets or target tenant details.
    let cross_company_path = format!("/companies/{}", company_b.id);
    let cross_team_path = format!("/team/{}", cleaner_b.id);
    for path in [
        cross_company_path.as_str(),
        cross_team_path.as_str(),
        "/companies/99999999",
        "/team/99999999",
    ] {
        let html_404 = app.get(path).with_cookies_from(&remembered_login).await;
        html_404.assert_not_found();
        let html_body = html_404.text();
        assert_no_secrets_or_traces(&format!("HTML 404 GET {path}"), &html_body, &secrets);
        assert!(!html_body.contains(&company_b.name));
        assert!(!html_body.contains(&cleaner_b.email));

        let json_404 = app
            .get(path)
            .with_cookies_from(&remembered_login)
            .header("accept", "application/json")
            .await;
        json_404.assert_not_found();
        let json_body = json_404.text();
        assert_no_secrets_or_traces(&format!("JSON 404 GET {path}"), &json_body, &secrets);
        assert!(!json_body.contains(&company_b.name));
        assert!(!json_body.contains(&cleaner_b.email));
    }

    // Validation failures on login/register must never flash submitted passwords back into the session.
    app.post("/login")
        .from("/login")
        .form([("email", admin_a.email.as_str()), ("password", "GeheimWachtwoord99!")])
        .await
        .assert_invalid(&["email"])
        .assert_session_missing_input("password");

    app.post("/register")
        .from("/register")
        .form([
            ("tenant_name", "Geen Lek Groep"),
            ("company_name", "Geen Lek B.V."),
            ("kvk_number", "1234"),
            ("btw_id", "NL123456789B01"),
            ("iban", "NL91ABNA0417164300"),
            ("name", "Geen Lek"),
            ("email", "geenlek@example.nl"),
            ("password", "GeheimWachtwoord99!"),
            ("password_confirmation", "GeheimWachtwoord99!"),
        ])
        .await
        .assert_invalid(&["kvk_number"])
        .assert_session_missing_input("password")
        .assert_session_missing_input("password_confirmation");

    Ok(())
}

#[laravel::test]
async fn redteam_sequential_admin_deactivation_and_company_archival_enforce_last_active_guards(
    app: Application,
) -> laravel::Result<()> {
    let tenant = Tenant::factory().create().await?;
    let admin_1 = User::factory().for_tenant(&tenant).admin().create().await?;
    let admin_2 = User::factory().for_tenant(&tenant).admin().create().await?;
    let company_1 = Company::factory().for_tenant(&tenant).create().await?;
    let company_2 = Company::factory().for_tenant(&tenant).create().await?;

    // Sequential admin deactivation: 2 -> 1 succeeds, 1 -> 0 is rejected.
    app.post(format!("/team/{}/deactivations", admin_1.id))
        .from("/team")
        .acting_as(&admin_2)
        .await
        .assert_redirect();
    assert!(!User::find_or_fail(admin_1.id).await?.is_active());

    app.post(format!("/team/{}/deactivations", admin_2.id))
        .from("/team")
        .acting_as(&admin_2)
        .await
        .assert_invalid(&["user"])
        .assert_invalid_messages(&[("user", "beheerder")]);
    assert!(User::find_or_fail(admin_2.id).await?.is_active());

    // Sequential company archival: 2 -> 1 succeeds, 1 -> 0 is rejected.
    app.post(format!("/companies/{}/archives", company_1.id))
        .from("/companies")
        .acting_as(&admin_2)
        .await
        .assert_redirect();
    assert!(!Company::find_or_fail(company_1.id).await?.is_active());

    app.post(format!("/companies/{}/archives", company_2.id))
        .from("/companies")
        .acting_as(&admin_2)
        .await
        .assert_invalid(&["company"])
        .assert_invalid_messages(&[("company", "bedrijf")]);
    assert!(Company::find_or_fail(company_2.id).await?.is_active());

    Ok(())
}

#[laravel::test]
async fn redteam_case_insensitive_duplicate_email_is_rejected_on_register_team_and_deactivated_login(
    app: Application,
) -> laravel::Result<()> {
    // Seed an initial tenant + admin with lowercase email.
    app.post("/register")
        .from("/register")
        .form([
            ("tenant_name", "Hoofdletter Test Groep"),
            ("company_name", "Hoofdletter Test B.V."),
            ("kvk_number", "12345678"),
            ("btw_id", "NL123456789B01"),
            ("iban", "NL91ABNA0417164300"),
            ("name", "Eerste Beheerder"),
            ("email", "user@example.nl"),
            ("password", "SterkWachtwoord123!"),
            ("password_confirmation", "SterkWachtwoord123!"),
        ])
        .await
        .assert_redirect_to("/dashboard")
        .assert_authenticated();

    let admin = User::query()
        .filter(User::email.eq("user@example.nl"))
        .first_or_fail()
        .await?;

    let initial_tenants = Tenant::query().count().await?;
    let initial_companies = Company::query().count().await?;
    let initial_users = User::query().count().await?;

    // Uppercase / mixed-case duplicates on POST /register must fail and roll back cleanly.
    for variant in ["USER@EXAMPLE.NL", "  User@Example.NL  "] {
        app.post("/register")
            .from("/register")
            .form([
                ("tenant_name", "Duplicaat Groep"),
                ("company_name", "Duplicaat B.V."),
                ("kvk_number", "87654321"),
                ("btw_id", "NL876543210B01"),
                ("iban", "NL91ABNA0417164300"),
                ("name", "Duplicaat Beheerder"),
                ("email", variant),
                ("password", "SterkWachtwoord123!"),
                ("password_confirmation", "SterkWachtwoord123!"),
            ])
            .await
            .assert_invalid(&["email"])
            .assert_guest();

        assert_eq!(Tenant::query().count().await?, initial_tenants);
        assert_eq!(Company::query().count().await?, initial_companies);
        assert_eq!(User::query().count().await?, initial_users);
    }

    // Uppercase / mixed-case duplicates on POST /team must fail without creating duplicate rows.
    for variant in ["USER@EXAMPLE.NL", "  User@Example.NL  "] {
        app.post("/team")
            .from("/team")
            .acting_as(&admin)
            .form([
                ("name", "Duplicaat Teamlid"),
                ("email", variant),
                ("role", "planner"),
                ("password", "SterkWachtwoord123!"),
            ])
            .await
            .assert_invalid(&["email"]);

        assert_eq!(User::query().count().await?, initial_users);
    }

    // Deactivated user cannot bypass deactivation by logging in with an uppercase email variant.
    app.post("/team")
        .from("/team")
        .acting_as(&admin)
        .form([
            ("name", "Gedeactiveerde Planner"),
            ("email", "planner-case@example.nl"),
            ("role", "planner"),
            ("password", "SterkWachtwoord123!"),
        ])
        .await
        .assert_redirect();

    let planner = User::query()
        .filter(User::email.eq("planner-case@example.nl"))
        .first_or_fail()
        .await?;

    app.post(format!("/team/{}/deactivations", planner.id))
        .from("/team")
        .acting_as(&admin)
        .await
        .assert_redirect();

    app.post("/login")
        .from("/login")
        .form([
            ("email", "PLANNER-CASE@EXAMPLE.NL"),
            ("password", "SterkWachtwoord123!"),
        ])
        .await
        .assert_invalid(&["email"])
        .assert_guest();

    Ok(())
}
