use app::models::User;
use laravel::db::{self, col};
use laravel::model::create;
use laravel::testing::prelude::*;

fn app_prod_debug_off() -> Application {
    app::testing::configure().with_env("APP_DEBUG", "false").create()
}

#[derive(Debug, db::FromRow)]
struct BoardRow {
    id: i64,
    user_id: i64,
    name: String,
}

#[derive(Debug, db::FromRow)]
struct ColumnRow {
    id: i64,
    board_id: i64,
    name: String,
    position: i64,
}

#[derive(Debug, db::FromRow)]
struct CardRow {
    id: i64,
    column_id: i64,
    title: String,
    description: Option<String>,
    position: i64,
}

#[derive(Debug, db::FromRow)]
struct UserAuthSecretsRow {
    password: String,
    remember_token: Option<String>,
}

async fn user_boards(user_id: u64) -> laravel::Result<Vec<BoardRow>> {
    db::table("boards")
        .filter(col("user_id").eq(user_id))
        .order_by("id")
        .get()
        .await
}

async fn board_columns(board_id: i64) -> laravel::Result<Vec<ColumnRow>> {
    db::table("columns")
        .filter(col("board_id").eq(board_id))
        .order_by("position")
        .order_by("id")
        .get()
        .await
}

async fn column_cards(column_id: i64) -> laravel::Result<Vec<CardRow>> {
    db::table("cards")
        .filter(col("column_id").eq(column_id))
        .order_by("position")
        .order_by("id")
        .get()
        .await
}

async fn create_board_for(app: &Application, user: &User, name: &str) -> laravel::Result<(BoardRow, Vec<ColumnRow>)> {
    let response = app.post("/boards").acting_as(user).form([("name", name)]).await;
    response.assert_redirect();

    let board = db::table("boards")
        .filter(col("user_id").eq(user.id))
        .order_by(col("id").desc())
        .first::<BoardRow>()
        .await?
        .expect("board row should exist");

    let columns = board_columns(board.id).await?;
    Ok((board, columns))
}

async fn create_card_in(
    app: &Application,
    user: &User,
    column_id: i64,
    title: &str,
    description: Option<&str>,
) -> laravel::Result<CardRow> {
    let response = match description {
        Some(desc) => {
            app.post(format!("/columns/{column_id}/cards"))
                .acting_as(user)
                .form([("title", title), ("description", desc)])
                .await
        }
        None => {
            app.post(format!("/columns/{column_id}/cards"))
                .acting_as(user)
                .form([("title", title)])
                .await
        }
    };
    response.assert_redirect();

    let card = db::table("cards")
        .filter(col("column_id").eq(column_id))
        .order_by(col("id").desc())
        .first::<CardRow>()
        .await?
        .expect("card row should exist");

    Ok(card)
}

async fn assert_board_ranks_contiguous(board_id: i64) -> laravel::Result<()> {
    let cols = board_columns(board_id).await?;
    for (idx, col_row) in cols.iter().enumerate() {
        let expected_pos = i64::try_from(idx)?;
        assert!(
            col_row.position >= 0,
            "column {} has negative position {}",
            col_row.id,
            col_row.position
        );
        assert_eq!(
            col_row.position, expected_pos,
            "column {} expected position {}, got {}",
            col_row.id, expected_pos, col_row.position
        );

        let cards = column_cards(col_row.id).await?;
        for (card_idx, card_row) in cards.iter().enumerate() {
            let expected_card_pos = i64::try_from(card_idx)?;
            assert!(
                card_row.position >= 0,
                "card {} has negative position {}",
                card_row.id,
                card_row.position
            );
            assert_eq!(
                card_row.position, expected_card_pos,
                "card {} in column {} expected position {}, got {}",
                card_row.id, col_row.id, expected_card_pos, card_row.position
            );
        }
    }
    Ok(())
}

fn assert_no_internal_leaks(context: &str, body: &str) {
    let lower = body.to_lowercase();
    let forbidden = [
        "testing.sqlite",
        "database.sqlite",
        ".sqlite",
        "storage/app",
        "no such table",
        "sqlstate",
        "select ",
        "insert ",
        "update ",
        "delete ",
        "drop table",
        "sqlite_master",
        "panicked at",
        "stack backtrace",
        "src/http/",
        "src/actions/",
        "src/models/",
        "laravel_http",
        "laravel_database",
        ".rs:",
    ];
    for needle in forbidden {
        assert!(
            !lower.contains(needle),
            "{context}: response leaked forbidden internal detail `{needle}`:\n{body}"
        );
    }
}

fn assert_no_secret_leaks(context: &str, body: &str, extra_secrets: &[&str]) {
    let lower = body.to_lowercase();
    for needle in ["$2b$", "$2y$", "$2a$", "password", "remember_token"] {
        assert!(
            !lower.contains(needle),
            "{context}: response leaked sensitive marker `{needle}`:\n{body}"
        );
    }
    for secret in extra_secrets {
        assert!(
            !body.contains(secret),
            "{context}: response leaked exact secret value:\n{body}"
        );
    }
}

// ============================================================================
// 1. IDOR & Broken Authorization
// ============================================================================

#[laravel::test]
async fn redteam_idor_cross_user_stealth_404_fires_before_validation(app: Application) -> laravel::Result<()> {
    let owner = User::factory().create().await?;
    let attacker = User::factory().create().await?;

    let (owner_board, owner_cols) = create_board_for(&app, &owner, "Owner Secret Board").await?;
    let owner_col = owner_cols[0].id;
    let owner_col_2 = owner_cols[1].id;
    let owner_card = create_card_in(
        &app,
        &owner,
        owner_col,
        "Owner Secret Card",
        Some("Sensitive roadmap details"),
    )
    .await?;

    let (attacker_board, attacker_cols) = create_board_for(&app, &attacker, "Attacker Board").await?;
    let attacker_col = attacker_cols[0].id;
    let attacker_card = create_card_in(&app, &attacker, attacker_col, "Attacker Card", None).await?;

    // Cross-user board endpoints: valid AND malformed/invalid payloads must all return stealth 404.
    app.get(format!("/boards/{}", owner_board.id))
        .acting_as(&attacker)
        .await
        .assert_not_found();
    app.get(format!("/boards/{}", owner_board.id))
        .acting_as(&attacker)
        .header("accept", "application/json")
        .await
        .assert_not_found();

    app.patch(format!("/boards/{}", owner_board.id))
        .acting_as(&attacker)
        .form([("name", "")])
        .await
        .assert_not_found();
    app.patch(format!("/boards/{}", owner_board.id))
        .acting_as(&attacker)
        .form([("unrelated", "1")])
        .await
        .assert_not_found();
    app.patch(format!("/boards/{}", owner_board.id))
        .acting_as(&attacker)
        .json(json!({ "name": "x".repeat(101) }))
        .await
        .assert_not_found();
    app.patch(format!("/boards/{}", owner_board.id))
        .acting_as(&attacker)
        .json(json!({}))
        .await
        .assert_not_found();

    app.delete(format!("/boards/{}", owner_board.id))
        .acting_as(&attacker)
        .json(json!({}))
        .await
        .assert_not_found();

    // Cross-user column endpoints: valid AND invalid/malformed payloads return stealth 404.
    app.post(format!("/boards/{}/columns", owner_board.id))
        .acting_as(&attacker)
        .form([("name", "")])
        .await
        .assert_not_found();
    app.post(format!("/boards/{}/columns", owner_board.id))
        .acting_as(&attacker)
        .json(json!({ "unexpected": 123 }))
        .await
        .assert_not_found();

    app.patch(format!("/columns/{owner_col}"))
        .acting_as(&attacker)
        .form([("name", "")])
        .await
        .assert_not_found();
    app.patch(format!("/columns/{owner_col}"))
        .acting_as(&attacker)
        .json(json!({ "name": "x".repeat(81) }))
        .await
        .assert_not_found();

    app.delete(format!("/columns/{owner_col}"))
        .acting_as(&attacker)
        .json(json!({}))
        .await
        .assert_not_found();

    // Cross-user card endpoints: valid AND invalid/malformed payloads return stealth 404.
    app.post(format!("/columns/{owner_col}/cards"))
        .acting_as(&attacker)
        .form([("title", "")])
        .await
        .assert_not_found();
    app.post(format!("/columns/{owner_col}/cards"))
        .acting_as(&attacker)
        .json(json!({ "title": "x".repeat(201), "description": "d".repeat(2001) }))
        .await
        .assert_not_found();

    app.patch(format!("/cards/{}", owner_card.id))
        .acting_as(&attacker)
        .form([("title", "")])
        .await
        .assert_not_found();
    app.patch(format!("/cards/{}", owner_card.id))
        .acting_as(&attacker)
        .json(json!({}))
        .await
        .assert_not_found();

    app.delete(format!("/cards/{}", owner_card.id))
        .acting_as(&attacker)
        .json(json!({}))
        .await
        .assert_not_found();

    // Cross-user card moves (moving owner's card OR moving attacker's card into owner's column_id).
    app.patch(format!("/cards/{}/move", owner_card.id))
        .acting_as(&attacker)
        .form([("column_id", owner_col_2), ("position", 0)])
        .await
        .assert_not_found();
    app.patch(format!("/cards/{}/move", owner_card.id))
        .acting_as(&attacker)
        .json(json!({ "column_id": attacker_col, "position": -999 }))
        .await
        .assert_not_found();
    app.patch(format!("/cards/{}/move", owner_card.id))
        .acting_as(&attacker)
        .json(json!({ "bad": "payload" }))
        .await
        .assert_not_found();

    // Attacker moving their OWN card into owner's column_id must return stealth 404 even with bad position!
    app.patch(format!("/cards/{}/move", attacker_card.id))
        .acting_as(&attacker)
        .form([("column_id", owner_col), ("position", 0)])
        .await
        .assert_not_found();
    app.patch(format!("/cards/{}/move", attacker_card.id))
        .acting_as(&attacker)
        .json(json!({ "column_id": owner_col, "position": -1 }))
        .await
        .assert_not_found();
    app.patch(format!("/cards/{}/move", attacker_card.id))
        .acting_as(&attacker)
        .json(json!({ "column_id": owner_col, "position": 999 }))
        .await
        .assert_not_found();

    // Verify zero DB mutations across both users.
    let reloaded_owner_board = db::table("boards")
        .find::<BoardRow>(owner_board.id)
        .await?
        .expect("owner board must remain");
    assert_eq!(reloaded_owner_board.name, "Owner Secret Board");
    assert_eq!(board_columns(owner_board.id).await?.len(), 3);

    let owner_cards = column_cards(owner_col).await?;
    assert_eq!(owner_cards.len(), 1);
    assert_eq!(owner_cards[0].id, owner_card.id);
    assert_eq!(owner_cards[0].title, "Owner Secret Card");
    assert_eq!(owner_cards[0].description.as_deref(), Some("Sensitive roadmap details"));
    assert_eq!(owner_cards[0].position, 0);
    assert!(column_cards(owner_col_2).await?.is_empty());

    let attacker_cards = column_cards(attacker_col).await?;
    assert_eq!(attacker_cards.len(), 1);
    assert_eq!(attacker_cards[0].id, attacker_card.id);
    assert_eq!(attacker_cards[0].column_id, attacker_col);
    assert_eq!(attacker_cards[0].position, 0);
    assert_eq!(user_boards(attacker.id).await?.len(), 1);
    assert_eq!(attacker_board.id, user_boards(attacker.id).await?[0].id);

    Ok(())
}

#[laravel::test]
async fn redteam_unauthenticated_requests_rejected_across_all_protected_endpoints(
    app: Application,
) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let (board, cols) = create_board_for(&app, &user, "Protected Board").await?;
    let col_id = cols[0].id;
    let card = create_card_in(&app, &user, col_id, "Protected Card", Some("Keep intact")).await?;

    // Every protected route rejects unauthenticated HTML/form requests with 302 -> /login.
    app.post("/logout").await.assert_redirect_to("/login");
    app.get("/boards").await.assert_redirect_to("/login");
    app.post("/boards")
        .form([("name", "Guest Board")])
        .await
        .assert_redirect_to("/login");
    app.get(format!("/boards/{}", board.id))
        .await
        .assert_redirect_to("/login");
    app.patch(format!("/boards/{}", board.id))
        .form([("name", "Guest Rename")])
        .await
        .assert_redirect_to("/login");
    app.delete(format!("/boards/{}", board.id))
        .await
        .assert_redirect_to("/login");
    app.post(format!("/boards/{}/columns", board.id))
        .form([("name", "Guest Col")])
        .await
        .assert_redirect_to("/login");
    app.patch(format!("/columns/{col_id}"))
        .form([("name", "Guest Col Rename")])
        .await
        .assert_redirect_to("/login");
    app.delete(format!("/columns/{col_id}"))
        .await
        .assert_redirect_to("/login");
    app.post(format!("/columns/{col_id}/cards"))
        .form([("title", "Guest Card")])
        .await
        .assert_redirect_to("/login");
    app.patch(format!("/cards/{}", card.id))
        .form([("title", "Guest Card Edit")])
        .await
        .assert_redirect_to("/login");
    app.delete(format!("/cards/{}", card.id))
        .await
        .assert_redirect_to("/login");
    app.patch(format!("/cards/{}/move", card.id))
        .form([("column_id", cols[1].id), ("position", 0)])
        .await
        .assert_redirect_to("/login");

    // Every protected route rejects unauthenticated JSON requests with 401 Unauthorized.
    app.post("/logout").json(json!({})).await.assert_unauthorized();
    app.get("/boards")
        .header("accept", "application/json")
        .await
        .assert_unauthorized();
    app.post("/boards")
        .json(json!({ "name": "Guest JSON Board" }))
        .await
        .assert_unauthorized();
    app.get(format!("/boards/{}", board.id))
        .header("accept", "application/json")
        .await
        .assert_unauthorized();
    app.patch(format!("/boards/{}", board.id))
        .json(json!({ "name": "Guest JSON Rename" }))
        .await
        .assert_unauthorized();
    app.delete(format!("/boards/{}", board.id))
        .json(json!({}))
        .await
        .assert_unauthorized();
    app.post(format!("/boards/{}/columns", board.id))
        .json(json!({ "name": "Guest JSON Col" }))
        .await
        .assert_unauthorized();
    app.patch(format!("/columns/{col_id}"))
        .json(json!({ "name": "Guest JSON Col Rename" }))
        .await
        .assert_unauthorized();
    app.delete(format!("/columns/{col_id}"))
        .json(json!({}))
        .await
        .assert_unauthorized();
    app.post(format!("/columns/{col_id}/cards"))
        .json(json!({ "title": "Guest JSON Card" }))
        .await
        .assert_unauthorized();
    app.patch(format!("/cards/{}", card.id))
        .json(json!({ "title": "Guest JSON Card Edit" }))
        .await
        .assert_unauthorized();
    app.delete(format!("/cards/{}", card.id))
        .json(json!({}))
        .await
        .assert_unauthorized();
    app.patch(format!("/cards/{}/move", card.id))
        .json(json!({ "column_id": cols[1].id, "position": 0 }))
        .await
        .assert_unauthorized();

    // Zero DB writes occurred.
    assert_eq!(user_boards(user.id).await?.len(), 1);
    let stored_board = db::table("boards")
        .find::<BoardRow>(board.id)
        .await?
        .expect("board should remain");
    assert_eq!(stored_board.name, "Protected Board");
    assert_eq!(board_columns(board.id).await?.len(), 3);
    let stored_cards = column_cards(col_id).await?;
    assert_eq!(stored_cards.len(), 1);
    assert_eq!(stored_cards[0].title, "Protected Card");
    assert_eq!(stored_cards[0].description.as_deref(), Some("Keep intact"));

    Ok(())
}

// ============================================================================
// 2. Replay, Session Invalidation, Brute-Force Throttling & Mass Assignment
// ============================================================================

#[laravel::test]
async fn redteam_pre_logout_session_cookie_replay_is_rejected(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() {
        password: "KanbanReplayPass123"
    })
    .await?;

    // Log in with remember=true so both session and remember cookies are captured.
    let login_response = app
        .post("/login")
        .form([
            ("email", user.email.as_str()),
            ("password", "KanbanReplayPass123"),
            ("remember", "true"),
        ])
        .await;
    login_response
        .assert_redirect_to("/boards")
        .assert_authenticated_as(&user);

    let session_cookie_name = laravel::config().session.cookie.clone();
    let captured_session_cookie = login_response
        .cookie(&session_cookie_name)
        .expect("login response must set session cookie");

    // Pre-logout cookie grants access.
    app.get("/boards").with_cookies_from(&login_response).await.assert_ok();

    // Perform logout using captured session cookies.
    let logout_response = app.post("/logout").with_cookies_from(&login_response).await;
    logout_response.assert_redirect_to("/login").assert_guest();

    // Replay the OLD captured cookie jar (session + remember cookies) from before logout.
    app.get("/boards")
        .with_cookies_from(&login_response)
        .await
        .assert_redirect_to("/login")
        .assert_guest();
    app.get("/boards")
        .with_cookies_from(&login_response)
        .header("accept", "application/json")
        .await
        .assert_unauthorized()
        .assert_guest();

    app.post("/boards")
        .with_cookies_from(&login_response)
        .form([("name", "Replayed Cookie Board")])
        .await
        .assert_redirect_to("/login")
        .assert_guest();
    app.post("/boards")
        .with_cookies_from(&login_response)
        .json(json!({ "name": "Replayed JSON Cookie Board" }))
        .await
        .assert_unauthorized()
        .assert_guest();

    // Replay the raw pre-logout session ID explicitly by cookie name.
    app.get("/boards")
        .cookie(&session_cookie_name, &captured_session_cookie)
        .await
        .assert_redirect_to("/login")
        .assert_guest();
    app.post("/boards")
        .cookie(&session_cookie_name, &captured_session_cookie)
        .json(json!({ "name": "Replayed Raw Session ID Board" }))
        .await
        .assert_unauthorized()
        .assert_guest();

    assert!(
        user_boards(user.id).await?.is_empty(),
        "replayed pre-logout cookies must create zero boards"
    );

    Ok(())
}

#[laravel::test]
async fn redteam_login_throttling_resists_case_bypass_and_clears_on_success(app: Application) -> laravel::Result<()> {
    let alice = create!(User::factory() {
        email: "alice.throttle@example.com",
        password: "KanbanPass123",
    })
    .await?;
    let bob = create!(User::factory() {
        email: "bob.throttle@example.com",
        password: "KanbanPass123",
    })
    .await?;
    let charlie = create!(User::factory() {
        email: "charlie.throttle@example.com",
        password: "KanbanPass123",
    })
    .await?;

    let ip_a = [198, 51, 100, 42];
    let mixed_cases = [
        "Alice.Throttle@Example.com",
        "ALICE.THROTTLE@EXAMPLE.COM",
        "aLiCe.tHrOtTlE@eXaMpLe.CoM",
        "alice.throttle@EXAMPLE.com",
        "ALICE.throttle@example.COM",
    ];

    for email_variant in mixed_cases {
        app.post("/login")
            .from("/login")
            .with_ip(ip_a)
            .form([("email", email_variant), ("password", "wrong-password")])
            .await
            .assert_invalid(&["email"])
            .assert_guest();
    }

    // 6th attempt using another case variation (even with correct password!) returns 429.
    app.post("/login")
        .from("/login")
        .with_ip(ip_a)
        .form([("email", "aLIce.THROTTLE@Example.COM"), ("password", "KanbanPass123")])
        .await
        .assert_too_many_requests()
        .assert_guest();

    // JSON attempt is also blocked with 429.
    app.post("/login")
        .with_ip(ip_a)
        .json(json!({
            "email": "alice.throttle@example.com",
            "password": "KanbanPass123",
        }))
        .await
        .assert_too_many_requests()
        .assert_guest();

    // Another account on the SAME IP is not throttled by Alice's bucket.
    app.post("/login")
        .with_ip(ip_a)
        .form([("email", "BOB.Throttle@Example.com"), ("password", "KanbanPass123")])
        .await
        .assert_redirect_to("/boards")
        .assert_authenticated_as(&bob);

    // Successful login clears existing failures from the throttle bucket.
    let ip_b = [198, 51, 100, 43];
    for i in 0..4 {
        let variant = if i % 2 == 0 {
            "Charlie.Throttle@Example.com"
        } else {
            "CHARLIE.THROTTLE@example.COM"
        };
        app.post("/login")
            .from("/login")
            .with_ip(ip_b)
            .form([("email", variant), ("password", "wrong-password")])
            .await
            .assert_invalid(&["email"])
            .assert_guest();
    }

    // 5th attempt succeeds and clears the counter back to 0.
    app.post("/login")
        .with_ip(ip_b)
        .form([("email", "CHARLIE.THROTTLE@example.com"), ("password", "KanbanPass123")])
        .await
        .assert_redirect_to("/boards")
        .assert_authenticated_as(&charlie);

    // Because the counter was cleared, 5 full failed attempts are permitted again before 429.
    for _ in 0..5 {
        app.post("/login")
            .from("/login")
            .with_ip(ip_b)
            .form([
                ("email", "charlie.throttle@example.com"),
                ("password", "wrong-password"),
            ])
            .await
            .assert_invalid(&["email"])
            .assert_guest();
    }
    app.post("/login")
        .from("/login")
        .with_ip(ip_b)
        .form([
            ("email", "charlie.throttle@example.com"),
            ("password", "wrong-password"),
        ])
        .await
        .assert_too_many_requests()
        .assert_guest();

    // Advancing clock past 1-minute window allows Alice to authenticate and clears her bucket.
    app.travel(2.minutes());
    app.post("/login")
        .with_ip(ip_a)
        .form([("email", "alice.throttle@example.com"), ("password", "KanbanPass123")])
        .await
        .assert_redirect_to("/boards")
        .assert_authenticated_as(&alice);

    Ok(())
}

#[laravel::test]
async fn redteam_mass_assignment_cannot_forge_ownership_or_positions(app: Application) -> laravel::Result<()> {
    let victim = User::factory().create().await?;
    let attacker = User::factory().create().await?;

    let (victim_board, victim_cols) = create_board_for(&app, &victim, "Victim Board").await?;
    let victim_col = victim_cols[0].id;

    // 1. POST /boards with forged user_id and id (both form and JSON).
    app.post("/boards")
        .acting_as(&attacker)
        .form([
            ("name", "Forged Form Board"),
            ("user_id", &victim.id.to_string()),
            ("id", "999999"),
        ])
        .await
        .assert_redirect();

    app.post("/boards")
        .acting_as(&attacker)
        .json(json!({
            "name": "Forged JSON Board",
            "user_id": victim.id,
            "id": 999998,
        }))
        .await
        .assert_redirect();

    let victim_boards = user_boards(victim.id).await?;
    assert_eq!(victim_boards.len(), 1);
    assert_eq!(victim_boards[0].id, victim_board.id);

    let attacker_boards = user_boards(attacker.id).await?;
    assert_eq!(attacker_boards.len(), 2);
    assert_eq!(attacker_boards[0].name, "Forged Form Board");
    assert_eq!(attacker_boards[1].name, "Forged JSON Board");
    for b in &attacker_boards {
        assert_eq!(u64::try_from(b.user_id)?, attacker.id);
        assert_ne!(b.id, 999_999);
        assert_ne!(b.id, 999_998);
    }

    let attacker_board_id = attacker_boards[0].id;
    let attacker_cols = board_columns(attacker_board_id).await?;
    let attacker_col_0 = attacker_cols[0].id;
    let attacker_col_1 = attacker_cols[1].id;

    // 2. POST /boards/{b}/columns with forged board_id and position=999 (form & JSON).
    app.post(format!("/boards/{attacker_board_id}/columns"))
        .acting_as(&attacker)
        .form([
            ("name", "Forged Form Col"),
            ("board_id", &victim_board.id.to_string()),
            ("position", "999"),
            ("id", "999997"),
        ])
        .await
        .assert_redirect();

    app.post(format!("/boards/{attacker_board_id}/columns"))
        .acting_as(&attacker)
        .json(json!({
            "name": "Forged JSON Col",
            "board_id": victim_board.id,
            "position": 999,
            "id": 999996,
        }))
        .await
        .assert_redirect();

    assert_eq!(board_columns(victim_board.id).await?.len(), 3);
    let updated_cols = board_columns(attacker_board_id).await?;
    assert_eq!(updated_cols.len(), 5);
    assert_eq!(updated_cols[3].name, "Forged Form Col");
    assert_eq!(updated_cols[3].position, 3);
    assert_eq!(updated_cols[3].board_id, attacker_board_id);
    assert_eq!(updated_cols[4].name, "Forged JSON Col");
    assert_eq!(updated_cols[4].position, 4);
    assert_eq!(updated_cols[4].board_id, attacker_board_id);

    // 3. POST /columns/{c}/cards with forged column_id, board_id, and position=999 (form & JSON).
    app.post(format!("/columns/{attacker_col_0}/cards"))
        .acting_as(&attacker)
        .form([
            ("title", "Forged Form Card"),
            ("column_id", &victim_col.to_string()),
            ("board_id", &victim_board.id.to_string()),
            ("position", "999"),
            ("id", "999995"),
        ])
        .await
        .assert_redirect();

    app.post(format!("/columns/{attacker_col_0}/cards"))
        .acting_as(&attacker)
        .json(json!({
            "title": "Forged JSON Card",
            "column_id": victim_col,
            "board_id": victim_board.id,
            "position": 999,
            "id": 999994,
        }))
        .await
        .assert_redirect();

    assert!(column_cards(victim_col).await?.is_empty());
    let attacker_cards = column_cards(attacker_col_0).await?;
    assert_eq!(attacker_cards.len(), 2);
    assert_eq!(attacker_cards[0].title, "Forged Form Card");
    assert_eq!(attacker_cards[0].column_id, attacker_col_0);
    assert_eq!(attacker_cards[0].position, 0);
    assert_eq!(attacker_cards[1].title, "Forged JSON Card");
    assert_eq!(attacker_cards[1].column_id, attacker_col_0);
    assert_eq!(attacker_cards[1].position, 1);

    // 4. PATCH /cards/{k} with forged column_id (victim or sibling column) and position=999 (form & JSON).
    let target_card_id = attacker_cards[0].id;
    app.patch(format!("/cards/{target_card_id}"))
        .acting_as(&attacker)
        .form([
            ("title", "Edited Form Card"),
            ("column_id", &victim_col.to_string()),
            ("position", "999"),
        ])
        .await
        .assert_redirect();

    app.patch(format!("/cards/{target_card_id}"))
        .acting_as(&attacker)
        .json(json!({
            "title": "Edited JSON Card",
            "description": "Clean description",
            "column_id": attacker_col_1,
            "position": 999,
        }))
        .await
        .assert_redirect();

    let reloaded = db::table("cards")
        .find::<CardRow>(target_card_id)
        .await?
        .expect("card should exist");
    assert_eq!(reloaded.title, "Edited JSON Card");
    assert_eq!(reloaded.description.as_deref(), Some("Clean description"));
    assert_eq!(reloaded.column_id, attacker_col_0);
    assert_eq!(reloaded.position, 0);
    assert!(column_cards(victim_col).await?.is_empty());
    assert!(column_cards(attacker_col_1).await?.is_empty());
    assert_board_ranks_contiguous(attacker_board_id).await?;

    Ok(())
}

// ============================================================================
// 3. Data Redaction & Debug-Off Error Safety
// ============================================================================

#[laravel::test(app = app_prod_debug_off)]
async fn redteam_debug_off_errors_never_leak_sqlite_queries_or_traces(app: Application) -> laravel::Result<()> {
    assert!(!laravel::config().app.debug, "APP_DEBUG must be false");

    let owner = User::factory().create().await?;
    let attacker = User::factory().create().await?;

    let (owner_board, owner_cols) = create_board_for(&app, &owner, "Owner Board").await?;
    let owner_col = owner_cols[0].id;
    let owner_card = create_card_in(&app, &owner, owner_col, "Owner Card", None).await?;

    let (attacker_board, attacker_cols) = create_board_for(&app, &attacker, "Attacker Board").await?;
    let (attacker_board_2, attacker_cols_2) = create_board_for(&app, &attacker, "Attacker Board 2").await?;
    let attacker_card = create_card_in(&app, &attacker, attacker_cols[0].id, "Attacker Card", None).await?;

    // 404 responses (fallback + missing + cross-user IDOR) in both HTML and JSON modes.
    let not_found_html = app.get("/nonexistent-redteam-route").acting_as(&attacker).await;
    not_found_html.assert_not_found();
    assert_no_internal_leaks("fallback 404 HTML", &not_found_html.text());

    let not_found_json = app
        .get("/nonexistent-redteam-route")
        .acting_as(&attacker)
        .header("accept", "application/json")
        .await;
    not_found_json.assert_not_found();
    assert_no_internal_leaks("fallback 404 JSON", &not_found_json.text());

    let idor_board_404 = app
        .get(format!("/boards/{}", owner_board.id))
        .acting_as(&attacker)
        .header("accept", "application/json")
        .await;
    idor_board_404.assert_not_found();
    assert_no_internal_leaks("IDOR board 404 JSON", &idor_board_404.text());

    let idor_card_404 = app
        .patch(format!("/cards/{}", owner_card.id))
        .acting_as(&attacker)
        .json(json!({ "title": "Hack" }))
        .await;
    idor_card_404.assert_not_found();
    assert_no_internal_leaks("IDOR card 404 JSON", &idor_card_404.text());

    let non_numeric_param = app
        .get("/boards/not-an-integer")
        .acting_as(&attacker)
        .header("accept", "application/json")
        .await;
    non_numeric_param.assert_client_error();
    assert_no_internal_leaks("non-numeric route param JSON", &non_numeric_param.text());

    // 422 validation & malformed JSON error responses.
    let blank_board_422 = app
        .post("/boards")
        .acting_as(&attacker)
        .json(json!({ "name": "" }))
        .await;
    blank_board_422.assert_unprocessable();
    assert_no_internal_leaks("blank board 422 JSON", &blank_board_422.text());

    let cross_board_422 = app
        .patch(format!("/cards/{}/move", attacker_card.id))
        .acting_as(&attacker)
        .json(json!({ "column_id": attacker_cols_2[0].id, "position": 0 }))
        .await;
    cross_board_422.assert_unprocessable();
    assert_no_internal_leaks("cross-board 422 JSON", &cross_board_422.text());

    let malformed_json = app
        .post("/boards")
        .acting_as(&attacker)
        .header("content-type", "application/json")
        .header("accept", "application/json")
        .body("{broken json")
        .await;
    malformed_json.assert_client_error();
    assert_no_internal_leaks("malformed JSON", &malformed_json.text());

    // Trigger genuine 500 database failure inside the isolated test transaction while APP_DEBUG=false.
    db::query!("DROP TABLE cards").statement().await?;

    let err_500_json = app
        .get(format!("/boards/{}", attacker_board.id))
        .acting_as(&attacker)
        .header("accept", "application/json")
        .await;
    err_500_json.assert_internal_server_error();
    assert_eq!(err_500_json.json()["message"], "Server Error");
    assert_no_internal_leaks("500 JSON", &err_500_json.text());

    let err_500_html = app
        .get(format!("/boards/{}", attacker_board_2.id))
        .acting_as(&attacker)
        .await;
    err_500_html.assert_internal_server_error();
    assert_no_internal_leaks("500 HTML", &err_500_html.text());

    let err_500_index = app
        .get("/boards")
        .acting_as(&attacker)
        .header("accept", "application/json")
        .await;
    err_500_index.assert_internal_server_error();
    assert_eq!(err_500_index.json()["message"], "Server Error");
    assert_no_internal_leaks("500 index JSON", &err_500_index.text());

    Ok(())
}

#[laravel::test]
async fn redteam_html_and_inertia_payloads_redact_password_hashes_and_remember_tokens(
    app: Application,
) -> laravel::Result<()> {
    let raw_password = "RedTeamSecretPassword99!";
    let user = create!(User::factory() {
        name: "Redteam Auditor",
        email: "auditor@example.com",
        password: raw_password,
    })
    .await?;

    // Inspect guest pages first (raw HTML + Inertia page JSON).
    for path in ["/", "/login", "/register"] {
        let resp = app.get(path).await;
        resp.assert_ok();
        let html = resp.text();
        assert_no_secret_leaks(&format!("guest HTML {path}"), &html, &[raw_password]);

        let inertia_json = serde_json::to_string(&resp.assert_inertia().page())?;
        assert_no_secret_leaks(&format!("guest Inertia JSON {path}"), &inertia_json, &[raw_password]);
    }

    // Log in with remember=true so both password hash and remember_token exist in DB.
    let login_res = app
        .post("/login")
        .form([
            ("email", user.email.as_str()),
            ("password", raw_password),
            ("remember", "true"),
        ])
        .await;
    login_res.assert_redirect_to("/boards").assert_authenticated_as(&user);

    let db_secrets = db::table("users")
        .find::<UserAuthSecretsRow>(user.id)
        .await?
        .expect("user row must exist");
    let remember_token = db_secrets
        .remember_token
        .expect("remember_token should be set after remember=true login");
    assert!(
        db_secrets.password.starts_with("$2b$") || db_secrets.password.starts_with("$2y$"),
        "expected bcrypt hash in database"
    );

    let (board, cols) = create_board_for(&app, &user, "Audit Workspace").await?;
    let _card = create_card_in(&app, &user, cols[0].id, "Audit Task", Some("Clean notes")).await?;

    let exact_secrets = [raw_password, db_secrets.password.as_str(), remember_token.as_str()];

    for path in ["/", "/boards", &format!("/boards/{}", board.id)] {
        let resp = app.get(path).with_cookies_from(&login_res).await;
        resp.assert_ok();
        let html = resp.text();
        assert_no_secret_leaks(&format!("authenticated HTML {path}"), &html, &exact_secrets);

        let inertia_json = serde_json::to_string(&resp.assert_inertia().page())?;
        assert_no_secret_leaks(
            &format!("authenticated Inertia JSON {path}"),
            &inertia_json,
            &exact_secrets,
        );
    }

    // Confirm failed login/register never flash submitted secret password into old input or response.
    let failed_login_redirect = app
        .post("/login")
        .from("/login")
        .form([("email", "nonexistent@example.com"), ("password", raw_password)])
        .follow_redirects()
        .await;
    failed_login_redirect.assert_ok();
    assert!(
        !failed_login_redirect.text().contains(raw_password),
        "failed login response must never echo submitted password"
    );

    let failed_register = app
        .post("/register")
        .from("/register")
        .form([
            ("name", "Bob"),
            ("email", "auditor@example.com"),
            ("password", raw_password),
            ("password_confirmation", raw_password),
        ])
        .follow_redirects()
        .await;
    failed_register.assert_ok();
    assert!(
        !failed_register.text().contains(raw_password),
        "failed registration response must never echo submitted password"
    );

    Ok(())
}

// ============================================================================
// 4. Deleted-State & Rank-Integrity Mutation
// ============================================================================

#[laravel::test]
async fn redteam_deleted_column_and_card_operations_return_404_with_zero_writes(
    app: Application,
) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let (board, cols) = create_board_for(&app, &user, "Lifecycle Board").await?;
    let todo_col = cols[0].id;
    let deleted_col = cols[1].id;
    let done_col = cols[2].id;

    let my_card = create_card_in(&app, &user, todo_col, "Keep Me", None).await?;
    let doomed_card_1 = create_card_in(&app, &user, deleted_col, "Doomed 1", None).await?;
    let doomed_card_2 = create_card_in(&app, &user, deleted_col, "Doomed 2", None).await?;

    // Delete middle column (In Progress).
    app.delete(format!("/columns/{deleted_col}"))
        .acting_as(&user)
        .await
        .assert_redirect();

    app.assert_database_missing("columns", json!({ "id": deleted_col }))
        .await;
    app.assert_database_missing("cards", json!({ "id": doomed_card_1.id }))
        .await;
    app.assert_database_missing("cards", json!({ "id": doomed_card_2.id }))
        .await;
    assert_board_ranks_contiguous(board.id).await?;

    // All operations targeting deleted_col must return 404 with zero partial writes.
    app.post(format!("/columns/{deleted_col}/cards"))
        .acting_as(&user)
        .form([("title", "Zombie Card")])
        .await
        .assert_not_found();
    app.post(format!("/columns/{deleted_col}/cards"))
        .acting_as(&user)
        .json(json!({ "title": "Zombie JSON Card" }))
        .await
        .assert_not_found();

    app.patch(format!("/columns/{deleted_col}"))
        .acting_as(&user)
        .form([("name", "Zombie Column")])
        .await
        .assert_not_found();
    app.patch(format!("/columns/{deleted_col}"))
        .acting_as(&user)
        .json(json!({ "name": "Zombie Column" }))
        .await
        .assert_not_found();

    app.delete(format!("/columns/{deleted_col}"))
        .acting_as(&user)
        .json(json!({}))
        .await
        .assert_not_found();

    app.patch(format!("/cards/{}/move", my_card.id))
        .acting_as(&user)
        .form([("column_id", deleted_col), ("position", 0)])
        .await
        .assert_not_found();
    app.patch(format!("/cards/{}/move", my_card.id))
        .acting_as(&user)
        .json(json!({ "column_id": deleted_col, "position": 0 }))
        .await
        .assert_not_found();

    // Verify no orphan cards were created and my_card remained untouched.
    assert!(column_cards(deleted_col).await?.is_empty());
    let reloaded_mine = db::table("cards")
        .find::<CardRow>(my_card.id)
        .await?
        .expect("my_card must remain");
    assert_eq!(reloaded_mine.column_id, todo_col);
    assert_eq!(reloaded_mine.position, 0);

    // Operations targeting a deleted card must return 404.
    app.delete(format!("/cards/{}", my_card.id))
        .acting_as(&user)
        .await
        .assert_redirect();

    app.patch(format!("/cards/{}", my_card.id))
        .acting_as(&user)
        .json(json!({ "title": "Zombie Edit" }))
        .await
        .assert_not_found();
    app.delete(format!("/cards/{}", my_card.id))
        .acting_as(&user)
        .json(json!({}))
        .await
        .assert_not_found();
    app.patch(format!("/cards/{}/move", my_card.id))
        .acting_as(&user)
        .json(json!({ "column_id": done_col, "position": 0 }))
        .await
        .assert_not_found();

    // Operations targeting a deleted board must return 404.
    app.delete(format!("/boards/{}", board.id))
        .acting_as(&user)
        .await
        .assert_redirect();

    app.get(format!("/boards/{}", board.id))
        .acting_as(&user)
        .await
        .assert_not_found();
    app.patch(format!("/boards/{}", board.id))
        .acting_as(&user)
        .json(json!({ "name": "Zombie Board" }))
        .await
        .assert_not_found();
    app.delete(format!("/boards/{}", board.id))
        .acting_as(&user)
        .json(json!({}))
        .await
        .assert_not_found();
    app.post(format!("/boards/{}/columns", board.id))
        .acting_as(&user)
        .json(json!({ "name": "Zombie Column" }))
        .await
        .assert_not_found();

    Ok(())
}

#[laravel::test]
async fn redteam_cross_board_move_422_and_sequential_rank_integrity(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let (board_1, b1_cols) = create_board_for(&app, &user, "Board Alpha").await?;
    let (board_2, b2_cols) = create_board_for(&app, &user, "Board Beta").await?;

    let c0 = b1_cols[0].id;
    let c1 = b1_cols[1].id;
    let c2 = b1_cols[2].id;
    let b2_c0 = b2_cols[0].id;

    let card_1 = create_card_in(&app, &user, c0, "Card 1", None).await?;
    let card_2 = create_card_in(&app, &user, c0, "Card 2", None).await?;
    let card_3 = create_card_in(&app, &user, c0, "Card 3", None).await?;
    let card_4 = create_card_in(&app, &user, c0, "Card 4", None).await?;
    let b2_card = create_card_in(&app, &user, b2_c0, "Board 2 Card", None).await?;

    // Cross-board move owned by the SAME user fails 422 on column_id (both form and JSON).
    app.patch(format!("/cards/{}/move", card_1.id))
        .acting_as(&user)
        .from(&format!("/boards/{}", board_1.id))
        .form([("column_id", b2_c0), ("position", 0)])
        .await
        .assert_invalid(&["column_id"]);

    app.patch(format!("/cards/{}/move", card_1.id))
        .acting_as(&user)
        .json(json!({ "column_id": b2_c0, "position": 0 }))
        .await
        .assert_unprocessable()
        .assert_invalid(&["column_id"]);

    assert_board_ranks_contiguous(board_1.id).await?;
    assert_board_ranks_contiguous(board_2.id).await?;
    assert_eq!(column_cards(b2_c0).await?.len(), 1);
    assert_eq!(column_cards(b2_c0).await?[0].id, b2_card.id);

    // Sequential moves, deletes, and creates preserve strict 0..N-1 contiguous ranks.
    // Move card_1: c0(0) -> c0(3)
    app.patch(format!("/cards/{}/move", card_1.id))
        .acting_as(&user)
        .json(json!({ "column_id": c0, "position": 3 }))
        .await
        .assert_redirect();
    assert_board_ranks_contiguous(board_1.id).await?;

    // Move card_2: c0(0) -> c1(0)
    app.patch(format!("/cards/{}/move", card_2.id))
        .acting_as(&user)
        .json(json!({ "column_id": c1, "position": 0 }))
        .await
        .assert_redirect();
    assert_board_ranks_contiguous(board_1.id).await?;

    // Move card_3: c0(0) -> c1(1)
    app.patch(format!("/cards/{}/move", card_3.id))
        .acting_as(&user)
        .json(json!({ "column_id": c1, "position": 1 }))
        .await
        .assert_redirect();
    assert_board_ranks_contiguous(board_1.id).await?;

    // Delete middle card in c0 (card_4) and create two new cards in c1 & c2.
    app.delete(format!("/cards/{}", card_4.id))
        .acting_as(&user)
        .await
        .assert_redirect();
    assert_board_ranks_contiguous(board_1.id).await?;

    let card_5 = create_card_in(&app, &user, c1, "Card 5", None).await?;
    let card_6 = create_card_in(&app, &user, c2, "Card 6", None).await?;
    assert_board_ranks_contiguous(board_1.id).await?;

    // Move card_5 from c1(2) -> c1(0)
    app.patch(format!("/cards/{}/move", card_5.id))
        .acting_as(&user)
        .json(json!({ "column_id": c1, "position": 0 }))
        .await
        .assert_redirect();
    assert_board_ranks_contiguous(board_1.id).await?;

    // Delete middle column c1 (cards card_5, card_2, card_3 cascade) & add new column.
    app.delete(format!("/columns/{c1}"))
        .acting_as(&user)
        .await
        .assert_redirect();
    assert_board_ranks_contiguous(board_1.id).await?;

    app.post(format!("/boards/{}/columns", board_1.id))
        .acting_as(&user)
        .form([("name", "Shipped")])
        .await
        .assert_redirect();
    assert_board_ranks_contiguous(board_1.id).await?;

    let final_cols = board_columns(board_1.id).await?;
    let col_summary: Vec<(&str, i64)> = final_cols
        .iter()
        .map(|col_row| (col_row.name.as_str(), col_row.position))
        .collect();
    assert_eq!(col_summary, [("To Do", 0), ("Done", 1), ("Shipped", 2)]);

    let c0_cards = column_cards(c0).await?;
    assert_eq!(c0_cards.len(), 1);
    assert_eq!(c0_cards[0].id, card_1.id);
    assert_eq!(c0_cards[0].position, 0);

    let c2_cards = column_cards(c2).await?;
    assert_eq!(c2_cards.len(), 1);
    assert_eq!(c2_cards[0].id, card_6.id);
    assert_eq!(c2_cards[0].position, 0);

    Ok(())
}
