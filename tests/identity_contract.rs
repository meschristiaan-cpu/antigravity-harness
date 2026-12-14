use app::domain::identity::{
    ActorScope, IdentityError, Role, ensure_can_archive_company, ensure_can_deactivate_user, validate_btw_id,
    validate_iana_timezone, validate_iban, validate_kvk, validate_payment_term_days,
};
use app::models::{Company, Tenant, User};
use laravel::testing::prelude::*;

#[laravel::test]
fn ac1_domain_validators_accept_valid_dutch_identifiers_and_reject_invalid() {
    assert_eq!(validate_kvk("12345678"), Ok("12345678".to_owned()));
    assert_eq!(validate_kvk("1234567"), Err(IdentityError::InvalidKvk));
    assert_eq!(validate_kvk("123456789"), Err(IdentityError::InvalidKvk));
    assert_eq!(validate_kvk("1234ABCD"), Err(IdentityError::InvalidKvk));

    assert_eq!(validate_btw_id("NL123456789B01"), Ok("NL123456789B01".to_owned()));
    assert_eq!(validate_btw_id("nl123456789b01"), Ok("NL123456789B01".to_owned()));
    assert_eq!(validate_btw_id("DE123456789B01"), Err(IdentityError::InvalidBtwId));
    assert_eq!(validate_btw_id("NL12345678B01"), Err(IdentityError::InvalidBtwId));
    assert_eq!(validate_btw_id("NL123456789A01"), Err(IdentityError::InvalidBtwId));

    assert_eq!(validate_iban("NL91ABNA0417164300"), Ok("NL91ABNA0417164300".to_owned()));
    assert_eq!(
        validate_iban("nl91 abna 0417 1643 00"),
        Ok("NL91ABNA0417164300".to_owned())
    );
    assert_eq!(validate_iban("NL00ABNA0417164300"), Err(IdentityError::InvalidIban));
    assert_eq!(validate_iban("NOT-AN-IBAN"), Err(IdentityError::InvalidIban));

    assert_eq!(
        validate_iana_timezone("Europe/Amsterdam"),
        Ok("Europe/Amsterdam".to_owned())
    );
    assert_eq!(validate_iana_timezone("UTC"), Ok("UTC".to_owned()));
    assert_eq!(
        validate_iana_timezone("Mars/Olympus"),
        Err(IdentityError::InvalidTimezone)
    );
    assert_eq!(validate_iana_timezone(""), Err(IdentityError::InvalidTimezone));

    assert_eq!(validate_payment_term_days(1), Ok(1));
    assert_eq!(validate_payment_term_days(14), Ok(14));
    assert_eq!(validate_payment_term_days(90), Ok(90));
    assert_eq!(
        validate_payment_term_days(0),
        Err(IdentityError::InvalidPaymentTermDays)
    );
    assert_eq!(
        validate_payment_term_days(-7),
        Err(IdentityError::InvalidPaymentTermDays)
    );
    assert_eq!(
        validate_payment_term_days(91),
        Err(IdentityError::InvalidPaymentTermDays)
    );
}

#[laravel::test]
fn ac4_domain_guard_blocks_archiving_sole_active_company() {
    let err = ensure_can_archive_company(false, 1).unwrap_err();
    assert_eq!(err, IdentityError::CannotArchiveLastActiveCompany);
    assert!(err.to_string().contains("bedrijf"));

    assert_eq!(
        ensure_can_archive_company(false, 0),
        Err(IdentityError::CannotArchiveLastActiveCompany)
    );
    assert_eq!(ensure_can_archive_company(false, 2), Ok(()));
    assert_eq!(ensure_can_archive_company(true, 1), Ok(()));
}

#[laravel::test]
fn ac6_domain_role_capability_matrix() {
    let admin = Role::TenantAdmin;
    assert!(admin.can_manage_users());
    assert!(admin.can_manage_companies());
    assert!(admin.can_manage_contracts());
    assert!(admin.can_manage_billing());
    assert!(admin.can_approve_visits());
    assert!(admin.can_roster());
    assert!(admin.can_manage_disputes());
    assert!(!admin.is_client_scoped());

    let planner = Role::Planner;
    assert!(!planner.can_manage_users());
    assert!(!planner.can_manage_companies());
    assert!(!planner.can_manage_contracts());
    assert!(!planner.can_manage_billing());
    assert!(planner.can_approve_visits());
    assert!(planner.can_roster());
    assert!(planner.can_manage_disputes());
    assert!(!planner.is_client_scoped());

    let cleaner = Role::Cleaner;
    assert!(!cleaner.can_manage_users());
    assert!(!cleaner.can_manage_companies());
    assert!(!cleaner.can_manage_contracts());
    assert!(!cleaner.can_manage_billing());
    assert!(!cleaner.can_approve_visits());
    assert!(!cleaner.can_roster());
    assert!(!cleaner.can_manage_disputes());
    assert!(!cleaner.is_client_scoped());

    let client = Role::ClientContact;
    assert!(!client.can_manage_users());
    assert!(!client.can_manage_companies());
    assert!(!client.can_manage_contracts());
    assert!(!client.can_manage_billing());
    assert!(!client.can_approve_visits());
    assert!(!client.can_roster());
    assert!(!client.can_manage_disputes());
    assert!(client.is_client_scoped());

    let scope = ActorScope::new(42, 7, Role::TenantAdmin);
    assert_eq!(scope.user_id, 42);
    assert_eq!(scope.tenant_id, 7);
    assert_eq!(scope.role, Role::TenantAdmin);
}

#[laravel::test]
fn ac10_domain_guard_blocks_deactivating_sole_active_tenant_admin() {
    let err = ensure_can_deactivate_user(Role::TenantAdmin, false, 1).unwrap_err();
    assert_eq!(err, IdentityError::CannotDeactivateLastTenantAdmin);
    assert!(err.to_string().contains("beheerder"));

    assert_eq!(ensure_can_deactivate_user(Role::TenantAdmin, false, 2), Ok(()));
    assert_eq!(ensure_can_deactivate_user(Role::Planner, false, 1), Ok(()));
    assert_eq!(ensure_can_deactivate_user(Role::Cleaner, false, 1), Ok(()));
    assert_eq!(ensure_can_deactivate_user(Role::ClientContact, false, 1), Ok(()));
    assert_eq!(ensure_can_deactivate_user(Role::TenantAdmin, true, 1), Ok(()));
}

#[laravel::test]
async fn ac1_register_atomically_creates_tenant_company_and_admin_with_defaults(
    app: Application,
) -> laravel::Result<()> {
    let response = app
        .post("/register")
        .from("/register")
        .form([
            ("tenant_name", "Fris & Helder Groep"),
            ("company_name", "Fris & Helder Noord B.V."),
            ("kvk_number", "12345678"),
            ("btw_id", "NL123456789B01"),
            ("iban", "NL91ABNA0417164300"),
            ("name", "Sanne de Vries"),
            ("email", "sanne@frishelder.nl"),
            ("password", "SterkWachtwoord123!"),
            ("password_confirmation", "SterkWachtwoord123!"),
        ])
        .await;

    response.assert_redirect_to("/dashboard").assert_authenticated();

    let user = User::query()
        .filter(User::email.eq("sanne@frishelder.nl"))
        .first_or_fail()
        .await?;
    assert_eq!(user.role, Role::TenantAdmin);
    assert!(user.is_active());

    let tenant = Tenant::find_or_fail(user.tenant_id).await?;
    assert_eq!(tenant.name, "Fris & Helder Groep");
    assert_eq!(tenant.timezone, "Europe/Amsterdam");
    assert!(tenant.is_active());

    let companies = Company::query().filter(Company::tenant_id.eq(tenant.id)).get().await?;
    assert_eq!(companies.len(), 1);
    assert_eq!(companies[0].name, "Fris & Helder Noord B.V.");
    assert_eq!(companies[0].kvk_number, "12345678");
    assert_eq!(companies[0].btw_id, "NL123456789B01");
    assert_eq!(companies[0].iban, "NL91ABNA0417164300");
    assert_eq!(companies[0].default_payment_term_days, 14);
    assert!(companies[0].is_active());

    Ok(())
}

#[laravel::test]
async fn ac1_register_invalid_inputs_roll_back_atomically_with_zero_orphans(app: Application) -> laravel::Result<()> {
    let existing = User::factory().admin().create().await?;
    let initial_tenants = Tenant::query().count().await?;
    let initial_companies = Company::query().count().await?;
    let initial_users = User::query().count().await?;

    let invalid_cases = [
        (
            "kvk_number",
            [
                ("tenant_name", "Orphan BV 1"),
                ("timezone", "Europe/Amsterdam"),
                ("company_name", "Orphan Entity 1"),
                ("kvk_number", "1234"),
                ("btw_id", "NL123456789B01"),
                ("iban", "NL91ABNA0417164300"),
                ("default_payment_term_days", "14"),
                ("name", "Jan Bakker"),
                ("email", "orphan1@example.nl"),
                ("password", "SterkWachtwoord123!"),
                ("password_confirmation", "SterkWachtwoord123!"),
            ],
        ),
        (
            "btw_id",
            [
                ("tenant_name", "Orphan BV 2"),
                ("timezone", "Europe/Amsterdam"),
                ("company_name", "Orphan Entity 2"),
                ("kvk_number", "12345678"),
                ("btw_id", "DE123456789B01"),
                ("iban", "NL91ABNA0417164300"),
                ("default_payment_term_days", "14"),
                ("name", "Jan Bakker"),
                ("email", "orphan2@example.nl"),
                ("password", "SterkWachtwoord123!"),
                ("password_confirmation", "SterkWachtwoord123!"),
            ],
        ),
        (
            "iban",
            [
                ("tenant_name", "Orphan BV 3"),
                ("timezone", "Europe/Amsterdam"),
                ("company_name", "Orphan Entity 3"),
                ("kvk_number", "12345678"),
                ("btw_id", "NL123456789B01"),
                ("iban", "NL00ABNA0417164300"),
                ("default_payment_term_days", "14"),
                ("name", "Jan Bakker"),
                ("email", "orphan3@example.nl"),
                ("password", "SterkWachtwoord123!"),
                ("password_confirmation", "SterkWachtwoord123!"),
            ],
        ),
        (
            "timezone",
            [
                ("tenant_name", "Orphan BV 4"),
                ("timezone", "Mars/Olympus"),
                ("company_name", "Orphan Entity 4"),
                ("kvk_number", "12345678"),
                ("btw_id", "NL123456789B01"),
                ("iban", "NL91ABNA0417164300"),
                ("default_payment_term_days", "14"),
                ("name", "Jan Bakker"),
                ("email", "orphan4@example.nl"),
                ("password", "SterkWachtwoord123!"),
                ("password_confirmation", "SterkWachtwoord123!"),
            ],
        ),
        (
            "email",
            [
                ("tenant_name", "Orphan BV 5"),
                ("timezone", "Europe/Amsterdam"),
                ("company_name", "Orphan Entity 5"),
                ("kvk_number", "12345678"),
                ("btw_id", "NL123456789B01"),
                ("iban", "NL91ABNA0417164300"),
                ("default_payment_term_days", "14"),
                ("name", "Jan Bakker"),
                ("email", existing.email.as_str()),
                ("password", "SterkWachtwoord123!"),
                ("password_confirmation", "SterkWachtwoord123!"),
            ],
        ),
    ];

    for (expected_field, form_data) in invalid_cases {
        app.post("/register")
            .from("/register")
            .form(form_data)
            .await
            .assert_invalid(&[expected_field])
            .assert_guest();

        assert_eq!(Tenant::query().count().await?, initial_tenants);
        assert_eq!(Company::query().count().await?, initial_companies);
        assert_eq!(User::query().count().await?, initial_users);
    }

    Ok(())
}

#[laravel::test]
async fn ac2_session_auth_logout_and_unauthenticated_guards(app: Application) -> laravel::Result<()> {
    for path in ["/dashboard", "/companies", "/team"] {
        app.get(path).await.assert_redirect_to("/login");
        app.get(path)
            .header("accept", "application/json")
            .await
            .assert_unauthorized();
    }

    let tenant = Tenant::factory().create().await?;
    let user = User::factory().for_tenant(&tenant).admin().create().await?;

    let login = app
        .post("/login")
        .from("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await;

    login.assert_redirect_to("/dashboard").assert_authenticated_as(&user);

    app.get("/dashboard").with_cookies_from(&login).await.assert_ok();

    let logout = app.post("/logout").with_cookies_from(&login).await;
    logout.assert_redirect_to("/login").assert_guest();

    app.get("/dashboard")
        .with_cookies_from(&logout)
        .await
        .assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn ac2_login_throttles_sixth_failed_attempt_with_429(app: Application) -> laravel::Result<()> {
    let user = User::factory().admin().create().await?;
    let client_ip = [203, 0, 113, 42];

    for _ in 0..5 {
        app.post("/login")
            .from("/login")
            .with_ip(client_ip)
            .form([("email", user.email.as_str()), ("password", "verkeerd")])
            .await
            .assert_invalid(&["email"])
            .assert_guest();
    }

    app.post("/login")
        .from("/login")
        .with_ip(client_ip)
        .form([("email", user.email.as_str()), ("password", "verkeerd")])
        .await
        .assert_too_many_requests()
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn ac3_tenant_admin_manages_and_soft_archives_companies_ignoring_forged_tenant(
    app: Application,
) -> laravel::Result<()> {
    let tenant_a = Tenant::factory().create().await?;
    let tenant_b = Tenant::factory().create().await?;
    let admin_a = User::factory().for_tenant(&tenant_a).admin().create().await?;
    let company_a1 = Company::factory().for_tenant(&tenant_a).create().await?;
    let _company_b1 = Company::factory().for_tenant(&tenant_b).create().await?;

    app.get("/companies")
        .acting_as(&admin_a)
        .await
        .assert_ok()
        .assert_inertia()
        .has_count("companies", 1)
        .equals("companies.0.id", company_a1.id);

    app.get(format!("/companies/{}", company_a1.id))
        .acting_as(&admin_a)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("company.id", company_a1.id)
        .equals("company.name", company_a1.name.as_str());

    let forged_tenant_id = tenant_b.id.to_string();
    app.post("/companies")
        .from("/companies")
        .acting_as(&admin_a)
        .form([
            ("name", "Schoonmaak Zuid B.V."),
            ("kvk_number", "87654321"),
            ("btw_id", "NL987654321B01"),
            ("iban", "NL91ABNA0417164300"),
            ("default_payment_term_days", "30"),
            ("tenant_id", forged_tenant_id.as_str()),
        ])
        .await
        .assert_redirect();

    let created = Company::query()
        .filter(Company::kvk_number.eq("87654321"))
        .first_or_fail()
        .await?;
    assert_eq!(created.tenant_id, tenant_a.id);
    assert_eq!(created.default_payment_term_days, 30);
    assert!(created.is_active());

    app.post(format!("/companies/{}/archives", created.id))
        .from("/companies")
        .acting_as(&admin_a)
        .await
        .assert_redirect();

    app.assert_model_exists(&created).await;
    let archived = Company::find_or_fail(created.id).await?;
    assert!(archived.archived_at.is_some());

    Ok(())
}

#[laravel::test]
async fn ac4_archiving_sole_remaining_active_company_is_rejected(app: Application) -> laravel::Result<()> {
    let tenant = Tenant::factory().create().await?;
    let admin = User::factory().for_tenant(&tenant).admin().create().await?;
    let sole_active = Company::factory().for_tenant(&tenant).create().await?;
    let _already_archived = Company::factory().for_tenant(&tenant).archived().create().await?;

    app.post(format!("/companies/{}/archives", sole_active.id))
        .from("/companies")
        .acting_as(&admin)
        .await
        .assert_invalid(&["company"])
        .assert_invalid_messages(&[("company", "bedrijf")]);

    let reloaded = Company::find_or_fail(sole_active.id).await?;
    assert!(reloaded.archived_at.is_none());

    Ok(())
}

#[laravel::test]
async fn ac5_tenant_admin_provisions_roles_ignores_forged_tenant_and_redacts_secrets(
    app: Application,
) -> laravel::Result<()> {
    let tenant_a = Tenant::factory().create().await?;
    let tenant_b = Tenant::factory().create().await?;
    let admin_a = User::factory().for_tenant(&tenant_a).admin().create().await?;
    let forged_tenant_id = tenant_b.id.to_string();

    let creations = [
        ("Piet Planner", "piet@schoon.nl", "planner", Role::Planner),
        ("Klaas Schoonmaker", "klaas@schoon.nl", "cleaner", Role::Cleaner),
        ("Lotte Klant", "lotte@klant.nl", "client_contact", Role::ClientContact),
        ("Mila Beheerder", "mila@schoon.nl", "tenant_admin", Role::TenantAdmin),
    ];

    for (name, email, role_value, expected_role) in creations {
        app.post("/team")
            .from("/team")
            .acting_as(&admin_a)
            .form([
                ("name", name),
                ("email", email),
                ("role", role_value),
                ("password", "SterkWachtwoord123!"),
                ("tenant_id", forged_tenant_id.as_str()),
            ])
            .await
            .assert_redirect();

        let created = User::query().filter(User::email.eq(email)).first_or_fail().await?;
        assert_eq!(created.tenant_id, tenant_a.id);
        assert_eq!(created.role, expected_role);
        assert!(created.is_active());
    }

    let team_response = app.get("/team").acting_as(&admin_a).await;
    team_response
        .assert_ok()
        .assert_dont_see("remember_token")
        .assert_inertia()
        .missing("auth.user.password")
        .missing("auth.user.remember_token")
        .has_count("users", 5)
        .each("users", |member| {
            member.has("id").missing("password").missing("remember_token").etc()
        });

    let dashboard_response = app.get("/dashboard").acting_as(&admin_a).await;
    dashboard_response
        .assert_ok()
        .assert_dont_see("remember_token")
        .assert_inertia()
        .missing("auth.user.password")
        .missing("auth.user.remember_token");

    Ok(())
}

#[laravel::test]
async fn ac6_non_admin_roles_receive_403_on_companies_and_team_endpoints(app: Application) -> laravel::Result<()> {
    let tenant = Tenant::factory().create().await?;
    let admin = User::factory().for_tenant(&tenant).admin().create().await?;
    let planner = User::factory().for_tenant(&tenant).planner().create().await?;
    let cleaner = User::factory().for_tenant(&tenant).cleaner().create().await?;
    let client = User::factory().for_tenant(&tenant).client_contact().create().await?;
    let _company_1 = Company::factory().for_tenant(&tenant).create().await?;
    let company_2 = Company::factory().for_tenant(&tenant).create().await?;

    for actor in [&planner, &cleaner, &client] {
        app.get("/companies").acting_as(actor).await.assert_forbidden();

        app.get(format!("/companies/{}", company_2.id))
            .acting_as(actor)
            .await
            .assert_forbidden();

        app.post("/companies")
            .acting_as(actor)
            .form([
                ("name", "Onbevoegd B.V."),
                ("kvk_number", "11223344"),
                ("btw_id", "NL112233445B01"),
                ("iban", "NL91ABNA0417164300"),
            ])
            .await
            .assert_forbidden();

        app.post(format!("/companies/{}/archives", company_2.id))
            .acting_as(actor)
            .await
            .assert_forbidden();

        app.get("/team").acting_as(actor).await.assert_forbidden();

        app.get(format!("/team/{}", admin.id))
            .acting_as(actor)
            .await
            .assert_forbidden();

        app.post("/team")
            .acting_as(actor)
            .form([
                ("name", "Onbevoegd Lid"),
                ("email", "onbevoegd@example.nl"),
                ("role", "cleaner"),
                ("password", "SterkWachtwoord123!"),
            ])
            .await
            .assert_forbidden();

        app.post(format!("/team/{}/deactivations", admin.id))
            .acting_as(actor)
            .await
            .assert_forbidden();
    }

    assert!(Company::find_or_fail(company_2.id).await?.is_active());
    assert!(User::find_or_fail(admin.id).await?.is_active());

    Ok(())
}

#[laravel::test]
async fn ac7_cross_tenant_probes_always_return_404_and_preserve_target_rows(app: Application) -> laravel::Result<()> {
    let tenant_a = Tenant::factory().create().await?;
    let tenant_b = Tenant::factory().create().await?;
    let admin_a = User::factory().for_tenant(&tenant_a).admin().create().await?;
    let _company_b1 = Company::factory().for_tenant(&tenant_b).create().await?;
    let company_b2 = Company::factory().for_tenant(&tenant_b).create().await?;
    let admin_b = User::factory().for_tenant(&tenant_b).admin().create().await?;
    let cleaner_b = User::factory().for_tenant(&tenant_b).cleaner().create().await?;

    // Confirm the endpoints exist and serve the owning tenant before probing cross-tenant isolation.
    app.get(format!("/companies/{}", company_b2.id))
        .acting_as(&admin_b)
        .await
        .assert_ok();
    app.get(format!("/team/{}", cleaner_b.id))
        .acting_as(&admin_b)
        .await
        .assert_ok()
        .assert_inertia()
        .equals("member.id", cleaner_b.id)
        .missing("member.password")
        .missing("member.remember_token");

    app.get(format!("/companies/{}", company_b2.id))
        .acting_as(&admin_a)
        .await
        .assert_not_found();

    app.post(format!("/companies/{}/archives", company_b2.id))
        .acting_as(&admin_a)
        .await
        .assert_not_found();

    app.get(format!("/team/{}", cleaner_b.id))
        .acting_as(&admin_a)
        .await
        .assert_not_found();

    app.post(format!("/team/{}/deactivations", cleaner_b.id))
        .acting_as(&admin_a)
        .await
        .assert_not_found();

    assert!(Company::find_or_fail(company_b2.id).await?.is_active());
    assert!(User::find_or_fail(cleaner_b.id).await?.is_active());

    Ok(())
}

#[laravel::test]
async fn ac8_soft_deactivating_user_sets_deactivated_at_and_preserves_row(app: Application) -> laravel::Result<()> {
    let tenant = Tenant::factory().create().await?;
    let admin = User::factory().for_tenant(&tenant).admin().create().await?;
    let planner = User::factory().for_tenant(&tenant).planner().create().await?;

    app.post(format!("/team/{}/deactivations", planner.id))
        .from("/team")
        .acting_as(&admin)
        .await
        .assert_redirect();

    app.assert_model_exists(&planner).await;
    let reloaded = User::find_or_fail(planner.id).await?;
    assert!(reloaded.deactivated_at.is_some());

    Ok(())
}

#[laravel::test]
async fn ac9_deactivated_user_cannot_login_and_existing_sessions_are_revoked_immediately(
    app: Application,
) -> laravel::Result<()> {
    let tenant = Tenant::factory().create().await?;
    let admin = User::factory().for_tenant(&tenant).admin().create().await?;
    let already_deactivated = User::factory()
        .for_tenant(&tenant)
        .cleaner()
        .deactivated()
        .create()
        .await?;
    let planner = User::factory().for_tenant(&tenant).planner().create().await?;

    app.post("/login")
        .from("/login")
        .form([("email", already_deactivated.email.as_str()), ("password", "password")])
        .await
        .assert_invalid(&["email"])
        .assert_guest();

    let web_session = app
        .post("/login")
        .form([("email", planner.email.as_str()), ("password", "password")])
        .await;
    web_session.assert_redirect_to("/dashboard");

    let json_session = app
        .post("/login")
        .form([("email", planner.email.as_str()), ("password", "password")])
        .await;
    json_session.assert_redirect_to("/dashboard");

    app.get("/dashboard").with_cookies_from(&web_session).await.assert_ok();

    app.post(format!("/team/{}/deactivations", planner.id))
        .acting_as(&admin)
        .await
        .assert_redirect();

    app.get("/dashboard")
        .with_cookies_from(&web_session)
        .await
        .assert_redirect_to("/login")
        .assert_guest();

    app.get("/dashboard")
        .with_cookies_from(&json_session)
        .header("accept", "application/json")
        .await
        .assert_unauthorized();

    Ok(())
}

#[laravel::test]
async fn ac10_deactivating_sole_remaining_active_tenant_admin_is_rejected(app: Application) -> laravel::Result<()> {
    let tenant = Tenant::factory().create().await?;
    let sole_admin = User::factory().for_tenant(&tenant).admin().create().await?;
    let _deactivated_admin = User::factory()
        .for_tenant(&tenant)
        .admin()
        .deactivated()
        .create()
        .await?;
    let _planner = User::factory().for_tenant(&tenant).planner().create().await?;

    app.post(format!("/team/{}/deactivations", sole_admin.id))
        .from("/team")
        .acting_as(&sole_admin)
        .await
        .assert_invalid(&["user"])
        .assert_invalid_messages(&[("user", "beheerder")]);

    let reloaded = User::find_or_fail(sole_admin.id).await?;
    assert!(reloaded.deactivated_at.is_none());

    Ok(())
}

#[laravel::test]
async fn ac11_guest_and_authenticated_inertia_pages_render_expected_components_and_props(
    app: Application,
) -> laravel::Result<()> {
    let login_page = app.get("/login").await.assert_ok().assert_inertia();
    assert_eq!(login_page.page().component, "Auth/Login");

    let register_page = app.get("/register").await.assert_ok().assert_inertia();
    assert_eq!(register_page.page().component, "Auth/Register");

    let tenant = Tenant::factory().with_timezone("Europe/Amsterdam").create().await?;
    let admin = User::factory().for_tenant(&tenant).admin().create().await?;
    let cleaner = User::factory().for_tenant(&tenant).cleaner().create().await?;
    let _active_1 = Company::factory().for_tenant(&tenant).create().await?;
    let _active_2 = Company::factory().for_tenant(&tenant).create().await?;
    let _archived = Company::factory().for_tenant(&tenant).archived().create().await?;

    let dashboard = app
        .get("/dashboard")
        .acting_as(&admin)
        .await
        .assert_ok()
        .assert_inertia();
    assert_eq!(dashboard.page().component, "Dashboard");
    dashboard
        .equals("auth.user.role", "tenant_admin")
        .equals("auth.tenant.name", tenant.name.as_str())
        .equals("auth.tenant.timezone", "Europe/Amsterdam")
        .equals("auth.permissions.can_manage_companies", true)
        .equals("auth.permissions.can_manage_users", true)
        .equals("active_companies_count", 2);

    let companies = app
        .get("/companies")
        .acting_as(&admin)
        .await
        .assert_ok()
        .assert_inertia();
    assert_eq!(companies.page().component, "Companies/Index");
    companies
        .has("companies")
        .equals("auth.user.role", "tenant_admin")
        .equals("auth.tenant.name", tenant.name.as_str());

    let team = app.get("/team").acting_as(&admin).await.assert_ok().assert_inertia();
    assert_eq!(team.page().component, "Team/Index");
    team.has("users")
        .equals("auth.user.role", "tenant_admin")
        .equals("auth.tenant.timezone", "Europe/Amsterdam");

    let cleaner_dashboard = app
        .get("/dashboard")
        .acting_as(&cleaner)
        .await
        .assert_ok()
        .assert_inertia();
    assert_eq!(cleaner_dashboard.page().component, "Dashboard");
    cleaner_dashboard
        .equals("auth.user.role", "cleaner")
        .equals("auth.tenant.name", tenant.name.as_str())
        .equals("auth.permissions.can_manage_companies", false)
        .equals("auth.permissions.can_manage_users", false);

    Ok(())
}
