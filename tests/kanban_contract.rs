use app::models::User;
use laravel::db::{self, col};
use laravel::model::create;
use laravel::testing::prelude::*;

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
        .get()
        .await
}

async fn column_cards(column_id: i64) -> laravel::Result<Vec<CardRow>> {
    db::table("cards")
        .filter(col("column_id").eq(column_id))
        .order_by("position")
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
        .expect("board row should be created");

    assert_eq!(board.name, name);
    assert_eq!(u64::try_from(board.user_id)?, user.id);
    response.assert_redirect_to(format!("/boards/{}", board.id));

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
        .expect("card row should be created");

    assert_eq!(card.column_id, column_id);
    Ok(card)
}

#[laravel::test]
async fn ac1_public_welcome_and_auth_pages_render(app: Application) {
    app.get("/").await.assert_ok().assert_inertia().component("Welcome");

    app.get("/login")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Auth/Login");

    app.get("/register")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Auth/Register");
}

#[laravel::test]
async fn ac1_registration_authenticates_and_rejects_invalid_inputs(app: Application) -> laravel::Result<()> {
    let register_response = app
        .post("/register")
        .from("/register")
        .form([
            ("name", "Alice"),
            ("email", "Alice@Example.com"),
            ("password", "KanbanPass123"),
            ("password_confirmation", "KanbanPass123"),
        ])
        .await;

    register_response.assert_redirect_to("/boards").assert_authenticated();

    let alice = User::first_where(User::email.eq("alice@example.com"))
        .await?
        .expect("registered user should exist with lowercase email");
    assert_eq!(alice.name, "Alice");
    register_response.assert_authenticated_as(&alice);

    // Duplicate email (case-insensitive normalization) must fail validation.
    app.post("/register")
        .from("/register")
        .form([
            ("name", "Alice Two"),
            ("email", "ALICE@example.com"),
            ("password", "KanbanPass123"),
            ("password_confirmation", "KanbanPass123"),
        ])
        .await
        .assert_invalid(&["email"])
        .assert_guest();

    // Short password must fail validation.
    app.post("/register")
        .from("/register")
        .form([
            ("name", "Short Pass"),
            ("email", "short@example.com"),
            ("password", "short"),
            ("password_confirmation", "short"),
        ])
        .await
        .assert_invalid(&["password"])
        .assert_guest();
    app.assert_database_missing("users", json!({ "email": "short@example.com" }))
        .await;

    // Unconfirmed password must fail validation.
    app.post("/register")
        .from("/register")
        .form([
            ("name", "Mismatch Pass"),
            ("email", "mismatch@example.com"),
            ("password", "KanbanPass123"),
            ("password_confirmation", "DifferentPass123"),
        ])
        .await
        .assert_invalid(&["password"])
        .assert_guest();
    app.assert_database_missing("users", json!({ "email": "mismatch@example.com" }))
        .await;

    Ok(())
}

#[laravel::test]
async fn ac1_login_logout_and_wrong_password_behavior(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() {
        password: "KanbanPass123"
    })
    .await?;

    // Wrong password fails on `email` and stays guest.
    app.post("/login")
        .from("/login")
        .form([("email", user.email.as_str()), ("password", "wrong-password")])
        .await
        .assert_invalid(&["email"])
        .assert_guest();

    // Valid credentials (case-insensitive email) log in and redirect to /boards.
    let upper_email = user.email.to_uppercase();
    let login_response = app
        .post("/login")
        .from("/login")
        .form([("email", upper_email.as_str()), ("password", "KanbanPass123")])
        .await;
    login_response
        .assert_redirect_to("/boards")
        .assert_authenticated_as(&user);

    app.get("/boards").with_cookies_from(&login_response).await.assert_ok();

    // Logout clears session and redirects to /login.
    let logout_response = app.post("/logout").with_cookies_from(&login_response).await;
    logout_response.assert_redirect_to("/login").assert_guest();

    app.get("/boards")
        .with_cookies_from(&logout_response)
        .await
        .assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn ac1_login_throttles_after_five_failed_attempts_per_email_and_ip(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() {
        password: "KanbanPass123"
    })
    .await?;

    let client_ip = [203, 0, 113, 10];
    for _ in 0..5 {
        app.post("/login")
            .from("/login")
            .with_ip(client_ip)
            .form([("email", user.email.as_str()), ("password", "wrong-password")])
            .await
            .assert_invalid(&["email"])
            .assert_guest();
    }

    // 6th failed attempt within 1 minute from same email+IP returns 429.
    let upper_email = user.email.to_uppercase();
    app.post("/login")
        .from("/login")
        .with_ip(client_ip)
        .form([("email", upper_email.as_str()), ("password", "wrong-password")])
        .await
        .assert_too_many_requests()
        .assert_guest();

    // A different IP is not throttled by the first IP's bucket.
    app.post("/login")
        .from("/login")
        .with_ip([203, 0, 113, 11])
        .form([("email", user.email.as_str()), ("password", "wrong-password")])
        .await
        .assert_invalid(&["email"])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn ac1_unauthenticated_requests_are_blocked(app: Application) {
    app.get("/boards").await.assert_redirect_to("/login");
    app.get("/boards/1").await.assert_redirect_to("/login");

    app.post("/boards")
        .json(json!({ "name": "Guest Board" }))
        .await
        .assert_unauthorized();

    app.patch("/boards/1")
        .json(json!({ "name": "Guest Rename" }))
        .await
        .assert_unauthorized();

    app.delete("/boards/1").json(json!({})).await.assert_unauthorized();

    app.post("/boards/1/columns")
        .json(json!({ "name": "Guest Column" }))
        .await
        .assert_unauthorized();

    app.patch("/columns/1")
        .json(json!({ "name": "Guest Column" }))
        .await
        .assert_unauthorized();

    app.delete("/columns/1").json(json!({})).await.assert_unauthorized();

    app.post("/columns/1/cards")
        .json(json!({ "title": "Guest Card" }))
        .await
        .assert_unauthorized();

    app.patch("/cards/1")
        .json(json!({ "title": "Guest Card" }))
        .await
        .assert_unauthorized();

    app.delete("/cards/1").json(json!({})).await.assert_unauthorized();

    app.patch("/cards/1/move")
        .json(json!({ "column_id": 1, "position": 0 }))
        .await
        .assert_unauthorized();
}

#[laravel::test]
async fn ac2_boards_crud_auto_seeds_columns_and_cascades_delete(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    // Empty workspace renders Boards/Index with empty boards list.
    app.get("/boards")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Boards/Index")
        .has_count("boards", 0);

    // Creating a board atomically seeds To Do (0), In Progress (1), Done (2).
    let (board, columns) = create_board_for(&app, &user, "Product Roadmap").await?;
    assert_eq!(columns.len(), 3);
    assert_eq!(columns[0].board_id, board.id);
    assert_eq!(columns[0].name, "To Do");
    assert_eq!(columns[0].position, 0);
    assert_eq!(columns[1].name, "In Progress");
    assert_eq!(columns[1].position, 1);
    assert_eq!(columns[2].name, "Done");
    assert_eq!(columns[2].position, 2);

    // Create a card in the first column so cascade delete on board is verified.
    let card = create_card_in(&app, &user, columns[0].id, "Initial task", Some("Seed card")).await?;

    // Create a second board to verify the switcher list.
    let (second_board, _) = create_board_for(&app, &user, "Hiring Pipeline").await?;

    app.get("/boards")
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Boards/Index")
        .has_count("boards", 2);

    app.get(format!("/boards/{}", board.id))
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Boards/Show")
        .has_count("boards", 2)
        .scope("board", |b| {
            b.equals("id", board.id)
                .equals("name", "Product Roadmap")
                .has_count("columns", 3)
                .equals("columns.0.name", "To Do")
                .equals("columns.0.position", 0)
                .has_count("columns.0.cards", 1)
                .equals("columns.0.cards.0.id", card.id)
                .equals("columns.0.cards.0.title", "Initial task")
                .equals("columns.0.cards.0.description", "Seed card")
                .equals("columns.0.cards.0.position", 0)
                .equals("columns.1.name", "In Progress")
                .equals("columns.1.position", 1)
                .has_count("columns.1.cards", 0)
                .equals("columns.2.name", "Done")
                .equals("columns.2.position", 2)
                .has_count("columns.2.cards", 0)
                .etc()
        });

    // Validation errors on create and rename (blank or > 100 chars).
    let too_long_name = "b".repeat(101);
    app.post("/boards")
        .acting_as(&user)
        .from("/boards")
        .form([("name", "   ")])
        .await
        .assert_invalid(&["name"]);
    app.post("/boards")
        .acting_as(&user)
        .from("/boards")
        .form([("name", too_long_name.as_str())])
        .await
        .assert_invalid(&["name"]);
    assert_eq!(user_boards(user.id).await?.len(), 2);

    app.patch(format!("/boards/{}", board.id))
        .acting_as(&user)
        .from(&format!("/boards/{}", board.id))
        .form([("name", "")])
        .await
        .assert_invalid(&["name"]);
    app.patch(format!("/boards/{}", board.id))
        .acting_as(&user)
        .from(&format!("/boards/{}", board.id))
        .form([("name", too_long_name.as_str())])
        .await
        .assert_invalid(&["name"]);

    // Valid board rename persists.
    app.patch(format!("/boards/{}", board.id))
        .acting_as(&user)
        .form([("name", "Platform Roadmap")])
        .await
        .assert_redirect();

    let updated_board = db::table("boards")
        .find::<BoardRow>(board.id)
        .await?
        .expect("board should still exist");
    assert_eq!(updated_board.name, "Platform Roadmap");

    // Deleting board cascades to its columns and cards while leaving other boards intact.
    app.delete(format!("/boards/{}", board.id))
        .acting_as(&user)
        .await
        .assert_redirect();

    app.assert_database_missing("boards", json!({ "id": board.id })).await;
    assert!(board_columns(board.id).await?.is_empty());
    assert!(column_cards(columns[0].id).await?.is_empty());
    app.assert_database_has("boards", json!({ "id": second_board.id }))
        .await;

    Ok(())
}

#[laravel::test]
async fn ac3_columns_create_rename_and_cascade_delete_compacts_positions(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let (board, initial_columns) = create_board_for(&app, &user, "Engineering").await?;

    // Appends at position 3.
    app.post(format!("/boards/{}/columns", board.id))
        .acting_as(&user)
        .form([("name", "Review")])
        .await
        .assert_redirect();

    let columns = board_columns(board.id).await?;
    assert_eq!(columns.len(), 4);
    assert_eq!(columns[3].name, "Review");
    assert_eq!(columns[3].position, 3);
    let review_col_id = columns[3].id;

    // Blank or > 80-char column names fail validation on create and rename.
    let too_long_col = "c".repeat(81);
    app.post(format!("/boards/{}/columns", board.id))
        .acting_as(&user)
        .from(&format!("/boards/{}", board.id))
        .form([("name", "   ")])
        .await
        .assert_invalid(&["name"]);
    app.post(format!("/boards/{}/columns", board.id))
        .acting_as(&user)
        .from(&format!("/boards/{}", board.id))
        .form([("name", too_long_col.as_str())])
        .await
        .assert_invalid(&["name"]);
    assert_eq!(board_columns(board.id).await?.len(), 4);

    app.patch(format!("/columns/{review_col_id}"))
        .acting_as(&user)
        .from(&format!("/boards/{}", board.id))
        .form([("name", "")])
        .await
        .assert_invalid(&["name"]);
    app.patch(format!("/columns/{review_col_id}"))
        .acting_as(&user)
        .from(&format!("/boards/{}", board.id))
        .form([("name", too_long_col.as_str())])
        .await
        .assert_invalid(&["name"]);

    // Valid rename preserves position.
    app.patch(format!("/columns/{review_col_id}"))
        .acting_as(&user)
        .form([("name", "QA Review")])
        .await
        .assert_redirect();

    let renamed = db::table("columns")
        .find::<ColumnRow>(review_col_id)
        .await?
        .expect("renamed column should exist");
    assert_eq!(renamed.name, "QA Review");
    assert_eq!(renamed.position, 3);

    // Populate In Progress (position 1) with cards, then delete it.
    let in_progress_id = initial_columns[1].id;
    let c1 = create_card_in(&app, &user, in_progress_id, "Task 1", None).await?;
    let c2 = create_card_in(&app, &user, in_progress_id, "Task 2", Some("Notes")).await?;

    app.delete(format!("/columns/{in_progress_id}"))
        .acting_as(&user)
        .await
        .assert_redirect();

    app.assert_database_missing("columns", json!({ "id": in_progress_id }))
        .await;
    app.assert_database_missing("cards", json!({ "id": c1.id })).await;
    app.assert_database_missing("cards", json!({ "id": c2.id })).await;

    // Sibling columns re-compact to contiguous 0..N-1.
    let remaining = board_columns(board.id).await?;
    let summary: Vec<(&str, i64)> = remaining
        .iter()
        .map(|col_row| (col_row.name.as_str(), col_row.position))
        .collect();
    assert_eq!(summary, [("To Do", 0), ("Done", 1), ("QA Review", 2)]);

    Ok(())
}

#[laravel::test]
async fn ac4_cards_crud_validation_and_delete_compacts_positions(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let (board, columns) = create_board_for(&app, &user, "Tasks").await?;
    let col_id = columns[0].id;

    let card1 = create_card_in(&app, &user, col_id, "First task", None).await?;
    let card2 = create_card_in(&app, &user, col_id, "Second task", Some("Initial details")).await?;
    let card3 = create_card_in(&app, &user, col_id, "Third task", None).await?;

    assert_eq!(card1.position, 0);
    assert_eq!(card1.description, None);
    assert_eq!(card2.position, 1);
    assert_eq!(card2.description.as_deref(), Some("Initial details"));
    assert_eq!(card3.position, 2);

    // Validation rejections on create and update.
    let too_long_title = "t".repeat(201);
    let too_long_desc = "d".repeat(2001);

    app.post(format!("/columns/{col_id}/cards"))
        .acting_as(&user)
        .from(&format!("/boards/{}", board.id))
        .form([("title", "   ")])
        .await
        .assert_invalid(&["title"]);

    app.post(format!("/columns/{col_id}/cards"))
        .acting_as(&user)
        .from(&format!("/boards/{}", board.id))
        .form([("title", too_long_title.as_str())])
        .await
        .assert_invalid(&["title"]);

    app.post(format!("/columns/{col_id}/cards"))
        .acting_as(&user)
        .from(&format!("/boards/{}", board.id))
        .form([("title", "Valid title"), ("description", too_long_desc.as_str())])
        .await
        .assert_invalid(&["description"]);
    assert_eq!(column_cards(col_id).await?.len(), 3);

    app.patch(format!("/cards/{}", card2.id))
        .acting_as(&user)
        .from(&format!("/boards/{}", board.id))
        .form([("title", "")])
        .await
        .assert_invalid(&["title"]);

    app.patch(format!("/cards/{}", card2.id))
        .acting_as(&user)
        .from(&format!("/boards/{}", board.id))
        .form([("title", too_long_title.as_str())])
        .await
        .assert_invalid(&["title"]);

    app.patch(format!("/cards/{}", card2.id))
        .acting_as(&user)
        .from(&format!("/boards/{}", board.id))
        .form([("title", "Valid"), ("description", too_long_desc.as_str())])
        .await
        .assert_invalid(&["description"]);

    // Update title & description, then clear description to empty/null.
    app.patch(format!("/cards/{}", card2.id))
        .acting_as(&user)
        .form([("title", "Second task updated"), ("description", "Refined notes")])
        .await
        .assert_redirect();

    let updated = db::table("cards")
        .find::<CardRow>(card2.id)
        .await?
        .expect("card should exist");
    assert_eq!(updated.title, "Second task updated");
    assert_eq!(updated.description.as_deref(), Some("Refined notes"));
    assert_eq!(updated.position, 1);

    app.patch(format!("/cards/{}", card2.id))
        .acting_as(&user)
        .form([("title", "Second task cleared"), ("description", "")])
        .await
        .assert_redirect();

    let cleared = db::table("cards")
        .find::<CardRow>(card2.id)
        .await?
        .expect("card should exist");
    assert_eq!(cleared.title, "Second task cleared");
    assert_eq!(cleared.description, None);

    // Deleting middle card compacts remaining cards to 0..N-1.
    app.delete(format!("/cards/{}", card2.id))
        .acting_as(&user)
        .await
        .assert_redirect();

    app.assert_database_missing("cards", json!({ "id": card2.id })).await;

    let remaining = column_cards(col_id).await?;
    let summary: Vec<(&str, i64)> = remaining
        .iter()
        .map(|card| (card.title.as_str(), card.position))
        .collect();
    assert_eq!(summary, [("First task", 0), ("Third task", 1)]);

    Ok(())
}

#[laravel::test]
async fn ac5_card_move_reorders_within_and_across_columns_atomically(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let (board, columns) = create_board_for(&app, &user, "Sprint").await?;
    let todo_id = columns[0].id;
    let in_progress_id = columns[1].id;

    let card_a = create_card_in(&app, &user, todo_id, "Card A", None).await?;
    let card_b = create_card_in(&app, &user, todo_id, "Card B", None).await?;
    let card_c = create_card_in(&app, &user, todo_id, "Card C", None).await?;
    let card_x = create_card_in(&app, &user, in_progress_id, "Card X", None).await?;

    // Reorder down within same column: A (0) -> 2 => [B (0), C (1), A (2)].
    app.patch(format!("/cards/{}/move", card_a.id))
        .acting_as(&user)
        .form([("column_id", todo_id), ("position", 2)])
        .await
        .assert_redirect();

    let todo_after_down: Vec<(i64, i64)> = column_cards(todo_id)
        .await?
        .into_iter()
        .map(|c| (c.id, c.position))
        .collect();
    assert_eq!(todo_after_down, [(card_b.id, 0), (card_c.id, 1), (card_a.id, 2)]);

    // Reorder up within same column: A (2) -> 0 => [A (0), B (1), C (2)].
    app.patch(format!("/cards/{}/move", card_a.id))
        .acting_as(&user)
        .form([("column_id", todo_id), ("position", 0)])
        .await
        .assert_redirect();

    let todo_after_up: Vec<(i64, i64)> = column_cards(todo_id)
        .await?
        .into_iter()
        .map(|c| (c.id, c.position))
        .collect();
    assert_eq!(todo_after_up, [(card_a.id, 0), (card_b.id, 1), (card_c.id, 2)]);

    // Move across columns: B (from To Do @ 1) -> In Progress @ 0 => To Do [A(0), C(1)], In Progress [B(0), X(1)].
    app.patch(format!("/cards/{}/move", card_b.id))
        .acting_as(&user)
        .form([("column_id", in_progress_id), ("position", 0)])
        .await
        .assert_redirect();

    let todo_after_cross: Vec<(i64, i64)> = column_cards(todo_id)
        .await?
        .into_iter()
        .map(|c| (c.id, c.position))
        .collect();
    assert_eq!(todo_after_cross, [(card_a.id, 0), (card_c.id, 1)]);

    let ip_after_cross: Vec<(i64, i64)> = column_cards(in_progress_id)
        .await?
        .into_iter()
        .map(|c| (c.id, c.position))
        .collect();
    assert_eq!(ip_after_cross, [(card_b.id, 0), (card_x.id, 1)]);

    // Confirm Inertia Boards/Show reflects the persisted ordered columns and cards.
    app.get(format!("/boards/{}", board.id))
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Boards/Show")
        .scope("board", |b| {
            b.has_count("columns.0.cards", 2)
                .equals("columns.0.cards.0.id", card_a.id)
                .equals("columns.0.cards.0.position", 0)
                .equals("columns.0.cards.1.id", card_c.id)
                .equals("columns.0.cards.1.position", 1)
                .has_count("columns.1.cards", 2)
                .equals("columns.1.cards.0.id", card_b.id)
                .equals("columns.1.cards.0.position", 0)
                .equals("columns.1.cards.1.id", card_x.id)
                .equals("columns.1.cards.1.position", 1)
                .etc()
        });

    Ok(())
}

#[laravel::test]
async fn ac5_card_move_rejects_cross_board_and_invalid_positions_without_mutation(
    app: Application,
) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let (board1, cols1) = create_board_for(&app, &user, "Board One").await?;
    let (_board2, cols2) = create_board_for(&app, &user, "Board Two").await?;

    let b1_todo = cols1[0].id;
    let b1_ip = cols1[1].id;
    let b2_todo = cols2[0].id;

    let c1 = create_card_in(&app, &user, b1_todo, "B1 Card 1", None).await?;
    let c2 = create_card_in(&app, &user, b1_todo, "B1 Card 2", None).await?;
    let d1 = create_card_in(&app, &user, b2_todo, "B2 Card 1", None).await?;

    // Cross-board column owned by the same user must fail validation on `column_id`.
    app.patch(format!("/cards/{}/move", c1.id))
        .acting_as(&user)
        .from(&format!("/boards/{}", board1.id))
        .form([("column_id", b2_todo), ("position", 0)])
        .await
        .assert_invalid(&["column_id"]);

    // Negative position fails validation on `position`.
    app.patch(format!("/cards/{}/move", c1.id))
        .acting_as(&user)
        .from(&format!("/boards/{}", board1.id))
        .form([("column_id", b1_todo), ("position", -1)])
        .await
        .assert_invalid(&["position"]);

    // Out-of-bounds position in same column fails validation on `position`.
    app.patch(format!("/cards/{}/move", c1.id))
        .acting_as(&user)
        .from(&format!("/boards/{}", board1.id))
        .form([("column_id", b1_todo), ("position", 2)])
        .await
        .assert_invalid(&["position"]);

    // Out-of-bounds position in another column on same board (empty column -> only 0 allowed) fails on `position`.
    app.patch(format!("/cards/{}/move", c1.id))
        .acting_as(&user)
        .from(&format!("/boards/{}", board1.id))
        .form([("column_id", b1_ip), ("position", 1)])
        .await
        .assert_invalid(&["position"]);

    // Verify zero rank mutations across all involved columns.
    let b1_cards: Vec<(i64, i64)> = column_cards(b1_todo)
        .await?
        .into_iter()
        .map(|c| (c.id, c.position))
        .collect();
    assert_eq!(b1_cards, [(c1.id, 0), (c2.id, 1)]);
    assert!(column_cards(b1_ip).await?.is_empty());

    let b2_cards: Vec<(i64, i64)> = column_cards(b2_todo)
        .await?
        .into_iter()
        .map(|c| (c.id, c.position))
        .collect();
    assert_eq!(b2_cards, [(d1.id, 0)]);

    Ok(())
}

#[laravel::test]
async fn ac6_cross_user_requests_return_stealth_404_with_zero_mutation(app: Application) -> laravel::Result<()> {
    let owner = User::factory().create().await?;
    let attacker = User::factory().create().await?;

    let (owner_board, owner_cols) = create_board_for(&app, &owner, "Owner Private Board").await?;
    let owner_todo = owner_cols[0].id;
    let owner_ip = owner_cols[1].id;
    let owner_card = create_card_in(&app, &owner, owner_todo, "Secret Roadmap Item", Some("Confidential")).await?;

    let (attacker_board, attacker_cols) = create_board_for(&app, &attacker, "Attacker Board").await?;
    let attacker_todo = attacker_cols[0].id;
    let attacker_card = create_card_in(&app, &attacker, attacker_todo, "Attacker Card", None).await?;

    // Every cross-user board, column, card, and cross-user move endpoint returns stealth 404.
    app.get(format!("/boards/{}", owner_board.id))
        .acting_as(&attacker)
        .await
        .assert_not_found();

    app.patch(format!("/boards/{}", owner_board.id))
        .acting_as(&attacker)
        .form([("name", "Tampered Board")])
        .await
        .assert_not_found();

    app.delete(format!("/boards/{}", owner_board.id))
        .acting_as(&attacker)
        .await
        .assert_not_found();

    app.post(format!("/boards/{}/columns", owner_board.id))
        .acting_as(&attacker)
        .form([("name", "Tampered Column")])
        .await
        .assert_not_found();

    app.patch(format!("/columns/{owner_todo}"))
        .acting_as(&attacker)
        .form([("name", "Tampered Column")])
        .await
        .assert_not_found();

    app.delete(format!("/columns/{owner_todo}"))
        .acting_as(&attacker)
        .await
        .assert_not_found();

    app.post(format!("/columns/{owner_todo}/cards"))
        .acting_as(&attacker)
        .form([("title", "Injected Card")])
        .await
        .assert_not_found();

    app.patch(format!("/cards/{}", owner_card.id))
        .acting_as(&attacker)
        .form([("title", "Tampered Card")])
        .await
        .assert_not_found();

    app.delete(format!("/cards/{}", owner_card.id))
        .acting_as(&attacker)
        .await
        .assert_not_found();

    app.patch(format!("/cards/{}/move", owner_card.id))
        .acting_as(&attacker)
        .form([("column_id", owner_ip), ("position", 0)])
        .await
        .assert_not_found();

    app.patch(format!("/cards/{}/move", attacker_card.id))
        .acting_as(&attacker)
        .form([("column_id", owner_todo), ("position", 0)])
        .await
        .assert_not_found();

    // Attacker index only shows attacker's own board.
    app.get("/boards")
        .acting_as(&attacker)
        .await
        .assert_ok()
        .assert_inertia()
        .component("Boards/Index")
        .has_count("boards", 1)
        .first("boards", |b| b.equals("id", attacker_board.id).etc());

    // Zero DB mutation on owner's board, columns, or card.
    let reloaded_board = db::table("boards")
        .find::<BoardRow>(owner_board.id)
        .await?
        .expect("owner board should remain");
    assert_eq!(reloaded_board.name, "Owner Private Board");
    assert_eq!(board_columns(owner_board.id).await?.len(), 3);

    let owner_todo_cards = column_cards(owner_todo).await?;
    assert_eq!(owner_todo_cards.len(), 1);
    assert_eq!(owner_todo_cards[0].id, owner_card.id);
    assert_eq!(owner_todo_cards[0].title, "Secret Roadmap Item");
    assert_eq!(owner_todo_cards[0].description.as_deref(), Some("Confidential"));
    assert_eq!(owner_todo_cards[0].position, 0);

    let attacker_todo_cards = column_cards(attacker_todo).await?;
    assert_eq!(attacker_todo_cards.len(), 1);
    assert_eq!(attacker_todo_cards[0].id, attacker_card.id);
    assert_eq!(attacker_todo_cards[0].column_id, attacker_todo);

    Ok(())
}

#[laravel::test]
async fn ac6_ac7_inertia_props_share_auth_user_without_secrets(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let (board, _) = create_board_for(&app, &user, "Security Audit").await?;

    let index_page = app.get("/boards").acting_as(&user).await.assert_ok().assert_inertia();

    index_page.component("Boards/Index").scope("auth.user", |u| {
        u.equals("id", user.id)
            .equals("name", &user.name)
            .equals("email", &user.email)
            .missing("password")
            .missing("remember_token")
            .etc()
    });

    let show_page = app
        .get(format!("/boards/{}", board.id))
        .acting_as(&user)
        .await
        .assert_ok()
        .assert_inertia();

    show_page.component("Boards/Show").scope("auth.user", |u| {
        u.equals("id", user.id)
            .equals("name", &user.name)
            .equals("email", &user.email)
            .missing("password")
            .missing("remember_token")
            .etc()
    });

    let serialized_props = serde_json::to_string(&show_page.page().props)?;
    assert!(!serialized_props.contains("\"password\""));
    assert!(!serialized_props.contains("remember_token"));

    Ok(())
}
