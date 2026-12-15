use app::actions::kanban;
use app::models::{Board, BoardPolicy, Card, Column, User};
use laravel::testing::prelude::*;
use laravel::validation::InvalidInput;

fn assert_invalid_field(err: laravel::Error, field: &str) {
    assert_eq!(err.status(), StatusCode::UNPROCESSABLE_ENTITY);
    let invalid = err.downcast_ref::<InvalidInput>().expect("expected InvalidInput error");
    assert!(
        invalid.errors().contains_key(field),
        "expected validation error for `{field}`, got {:?}",
        invalid.errors()
    );
}

#[laravel::test]
async fn board_creation_seeds_default_columns_and_lists_counts(_app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let other_user = User::factory().create().await?;

    let board_a = kanban::create_board_with_defaults(&user, "  Product Roadmap  ").await?;
    assert_eq!(board_a.user_id, user.id);
    assert_eq!(board_a.name, "Product Roadmap");

    let board_b = kanban::create_board_with_defaults(&user, "Hiring").await?;
    let _other_board = kanban::create_board_with_defaults(&other_user, "Other").await?;

    let columns = Column::query()
        .filter(Column::board_id.eq(board_a.id))
        .order_by(Column::position.asc())
        .get()
        .await?;
    let names_and_positions: Vec<(&str, i64)> = columns.iter().map(|col| (col.name.as_str(), col.position)).collect();
    assert_eq!(names_and_positions, [("To Do", 0), ("In Progress", 1), ("Done", 2)]);

    let _c1 = kanban::create_card(&columns[0], "First card", Some("Details")).await?;
    let _c2 = kanban::create_card(&columns[1], "Second card", Some("   ")).await?;

    let summaries = kanban::list_user_boards(&user).await?;
    assert_eq!(summaries.len(), 2);
    assert_eq!(summaries[0].id, board_a.id);
    assert_eq!(summaries[0].name, "Product Roadmap");
    assert_eq!(summaries[0].columns_count, 3);
    assert_eq!(summaries[0].cards_count, 2);
    assert_eq!(summaries[1].id, board_b.id);
    assert_eq!(summaries[1].columns_count, 3);
    assert_eq!(summaries[1].cards_count, 0);

    let (view, view_boards) = kanban::load_board_view(&user, board_a.clone()).await?;
    assert_eq!(view.id, board_a.id);
    assert_eq!(view.columns.len(), 3);
    assert_eq!(view.columns[0].cards.len(), 1);
    assert_eq!(view.columns[0].cards[0].description.as_deref(), Some("Details"));
    assert_eq!(view.columns[1].cards.len(), 1);
    assert_eq!(view.columns[1].cards[0].description, None);
    assert_eq!(view_boards.len(), 2);

    Ok(())
}

#[laravel::test]
async fn board_rename_and_cascade_delete_preserve_sibling_boards(_app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let board = kanban::create_board_with_defaults(&user, "Old Board").await?;
    let keeper = kanban::create_board_with_defaults(&user, "Keeper Board").await?;

    let renamed = kanban::rename_board(board, "  New Board ").await?;
    assert_eq!(renamed.name, "New Board");

    let cols = Column::query()
        .filter(Column::board_id.eq(renamed.id))
        .order_by(Column::position.asc())
        .get()
        .await?;
    let card = kanban::create_card(&cols[0], "Task", None).await?;
    let keeper_cols = Column::query().filter(Column::board_id.eq(keeper.id)).get().await?;
    let keeper_card = kanban::create_card(&keeper_cols[0], "Keep me", None).await?;

    kanban::delete_board(renamed).await?;

    assert!(Board::find(keeper.id).await?.is_some());
    assert!(Card::find(keeper_card.id).await?.is_some());
    assert_eq!(Column::query().filter(Column::board_id.eq(keeper.id)).count().await?, 3);
    assert!(Card::find(card.id).await?.is_none());
    assert_eq!(
        Column::query()
            .filter(Column::board_id.eq(cols[0].board_id))
            .count()
            .await?,
        0
    );

    Ok(())
}

#[laravel::test]
async fn column_create_rename_and_delete_compacts_siblings(_app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let board = kanban::create_board_with_defaults(&user, "Engineering").await?;

    let review = kanban::create_column(&board, "Review").await?;
    assert_eq!(review.position, 3);
    let review = kanban::rename_column(review, "QA Review").await?;
    assert_eq!(review.name, "QA Review");
    assert_eq!(review.position, 3);

    let cols = Column::query()
        .filter(Column::board_id.eq(board.id))
        .order_by(Column::position.asc())
        .get()
        .await?;
    let in_progress = cols[1].clone();
    let card1 = kanban::create_card(&in_progress, "One", None).await?;
    let card2 = kanban::create_card(&in_progress, "Two", None).await?;

    kanban::delete_column(in_progress).await?;

    assert!(Card::find(card1.id).await?.is_none());
    assert!(Card::find(card2.id).await?.is_none());

    let remaining = Column::query()
        .filter(Column::board_id.eq(board.id))
        .order_by(Column::position.asc())
        .get()
        .await?;
    let summary: Vec<(&str, i64)> = remaining.iter().map(|col| (col.name.as_str(), col.position)).collect();
    assert_eq!(summary, [("To Do", 0), ("Done", 1), ("QA Review", 2)]);

    Ok(())
}

#[laravel::test]
async fn card_update_and_delete_compacts_positions(_app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let board = kanban::create_board_with_defaults(&user, "Cards").await?;
    let todo = Column::query()
        .filter(Column::board_id.eq(board.id))
        .order_by(Column::position.asc())
        .first()
        .await?
        .expect("default column should exist");

    let c1 = kanban::create_card(&todo, "First", None).await?;
    let c2 = kanban::create_card(&todo, "Second", Some("Initial")).await?;
    let c3 = kanban::create_card(&todo, "Third", None).await?;
    assert_eq!((c1.position, c2.position, c3.position), (0, 1, 2));

    let c2 = kanban::update_card(c2, "Second updated", Some("")).await?;
    assert_eq!(c2.title, "Second updated");
    assert_eq!(c2.description, None);

    kanban::delete_card(c2).await?;

    let remaining = Card::query()
        .filter(Card::column_id.eq(todo.id))
        .order_by(Card::position.asc())
        .get()
        .await?;
    let summary: Vec<(u64, i64)> = remaining.iter().map(|c| (c.id, c.position)).collect();
    assert_eq!(summary, [(c1.id, 0), (c3.id, 1)]);

    Ok(())
}

#[laravel::test]
async fn move_card_reorders_within_and_across_columns(_app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let board = kanban::create_board_with_defaults(&user, "Sprint").await?;
    let cols = Column::query()
        .filter(Column::board_id.eq(board.id))
        .order_by(Column::position.asc())
        .get()
        .await?;
    let todo = &cols[0];
    let in_progress = &cols[1];

    let a = kanban::create_card(todo, "A", None).await?;
    let b = kanban::create_card(todo, "B", None).await?;
    let c = kanban::create_card(todo, "C", None).await?;
    let x = kanban::create_card(in_progress, "X", None).await?;

    // Intra-column down: A (0) -> 2 => [B(0), C(1), A(2)]
    let a = kanban::move_card(&user, &board, todo, a, todo.id, 2).await?;
    assert_eq!(a.position, 2);
    let todo_ids: Vec<(u64, i64)> = Card::query()
        .filter(Card::column_id.eq(todo.id))
        .order_by(Card::position.asc())
        .get()
        .await?
        .into_iter()
        .map(|card| (card.id, card.position))
        .collect();
    assert_eq!(todo_ids, [(b.id, 0), (c.id, 1), (a.id, 2)]);

    // Intra-column up: A (2) -> 0 => [A(0), B(1), C(2)]
    let a = kanban::move_card(&user, &board, todo, a, todo.id, 0).await?;
    assert_eq!(a.position, 0);
    let todo_ids: Vec<(u64, i64)> = Card::query()
        .filter(Card::column_id.eq(todo.id))
        .order_by(Card::position.asc())
        .get()
        .await?
        .into_iter()
        .map(|card| (card.id, card.position))
        .collect();
    assert_eq!(todo_ids, [(a.id, 0), (b.id, 1), (c.id, 2)]);

    // Cross-column: B (todo @ 1) -> in_progress @ 0 => todo [A(0), C(1)], in_progress [B(0), X(1)]
    let b = Card::find(b.id).await?.expect("card B should exist");
    let moved_b = kanban::move_card(&user, &board, todo, b, in_progress.id, 0).await?;
    assert_eq!(moved_b.column_id, in_progress.id);
    assert_eq!(moved_b.position, 0);

    let todo_after: Vec<(u64, i64)> = Card::query()
        .filter(Card::column_id.eq(todo.id))
        .order_by(Card::position.asc())
        .get()
        .await?
        .into_iter()
        .map(|card| (card.id, card.position))
        .collect();
    assert_eq!(todo_after, [(a.id, 0), (c.id, 1)]);

    let ip_after: Vec<(u64, i64)> = Card::query()
        .filter(Card::column_id.eq(in_progress.id))
        .order_by(Card::position.asc())
        .get()
        .await?
        .into_iter()
        .map(|card| (card.id, card.position))
        .collect();
    assert_eq!(ip_after, [(moved_b.id, 0), (x.id, 1)]);

    Ok(())
}

#[laravel::test]
async fn move_card_rejects_cross_board_and_out_of_bounds_without_mutation(_app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let board1 = kanban::create_board_with_defaults(&user, "Board One").await?;
    let board2 = kanban::create_board_with_defaults(&user, "Board Two").await?;

    let cols1 = Column::query()
        .filter(Column::board_id.eq(board1.id))
        .order_by(Column::position.asc())
        .get()
        .await?;
    let cols2 = Column::query()
        .filter(Column::board_id.eq(board2.id))
        .order_by(Column::position.asc())
        .get()
        .await?;

    let b1_todo = &cols1[0];
    let b1_ip = &cols1[1];
    let b2_todo = &cols2[0];

    let c1 = kanban::create_card(b1_todo, "B1 C1", None).await?;
    let c2 = kanban::create_card(b1_todo, "B1 C2", None).await?;

    // Cross-board (same user) fails validation on `column_id`.
    let err = kanban::move_card(&user, &board1, b1_todo, c1.clone(), b2_todo.id, 0)
        .await
        .expect_err("cross-board move must fail");
    assert_invalid_field(err, "column_id");

    // Negative position fails validation on `position`.
    let err = kanban::move_card(&user, &board1, b1_todo, c1.clone(), b1_todo.id, -1)
        .await
        .expect_err("negative position must fail");
    assert_invalid_field(err, "position");

    // Out-of-bounds in same column (`2` when len is `2`) fails on `position`.
    let err = kanban::move_card(&user, &board1, b1_todo, c1.clone(), b1_todo.id, 2)
        .await
        .expect_err("out-of-bounds same-column position must fail");
    assert_invalid_field(err, "position");

    // Out-of-bounds in empty destination column (`1` when len is `0`) fails on `position`.
    let err = kanban::move_card(&user, &board1, b1_todo, c1.clone(), b1_ip.id, 1)
        .await
        .expect_err("out-of-bounds cross-column position must fail");
    assert_invalid_field(err, "position");

    // Verify zero mutations occurred.
    let remaining: Vec<(u64, i64)> = Card::query()
        .filter(Card::column_id.eq(b1_todo.id))
        .order_by(Card::position.asc())
        .get()
        .await?
        .into_iter()
        .map(|card| (card.id, card.position))
        .collect();
    assert_eq!(remaining, [(c1.id, 0), (c2.id, 1)]);
    assert_eq!(Card::query().filter(Card::column_id.eq(b1_ip.id)).count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn cross_user_isolation_and_policy_return_stealth_404(_app: Application) -> laravel::Result<()> {
    let owner = User::factory().create().await?;
    let attacker = User::factory().create().await?;

    let owner_board = kanban::create_board_with_defaults(&owner, "Private Board").await?;
    let owner_col = Column::query()
        .filter(Column::board_id.eq(owner_board.id))
        .order_by(Column::position.asc())
        .first()
        .await?
        .expect("owner column should exist");
    let owner_card = kanban::create_card(&owner_col, "Secret Card", None).await?;

    let attacker_board = kanban::create_board_with_defaults(&attacker, "Attacker Board").await?;
    let attacker_col = Column::query()
        .filter(Column::board_id.eq(attacker_board.id))
        .order_by(Column::position.asc())
        .first()
        .await?
        .expect("attacker column should exist");
    let attacker_card = kanban::create_card(&attacker_col, "Attacker Card", None).await?;

    assert!(BoardPolicy::manage(&owner, &owner_board));
    assert!(!BoardPolicy::manage(&attacker, &owner_board));

    assert_eq!(
        kanban::find_owned_board(&attacker, owner_board.id)
            .await
            .expect_err("cross-user board lookup must 404")
            .status(),
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        kanban::find_owned_column(&attacker, owner_col.id)
            .await
            .expect_err("cross-user column lookup must 404")
            .status(),
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        kanban::find_owned_card(&attacker, owner_card.id)
            .await
            .expect_err("cross-user card lookup must 404")
            .status(),
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        kanban::find_owned_board(&owner, 999_999_999)
            .await
            .expect_err("missing board lookup must 404")
            .status(),
        StatusCode::NOT_FOUND
    );

    // Moving attacker's card into owner's column returns stealth 404 without mutating either column.
    let err = kanban::move_card(
        &attacker,
        &attacker_board,
        &attacker_col,
        attacker_card.clone(),
        owner_col.id,
        0,
    )
    .await
    .expect_err("cross-user target column move must 404");
    assert_eq!(err.status(), StatusCode::NOT_FOUND);

    // Moving owner's card as attacker returns stealth 404.
    let err = kanban::move_card(
        &attacker,
        &owner_board,
        &owner_col,
        owner_card.clone(),
        attacker_col.id,
        0,
    )
    .await
    .expect_err("cross-user source card move must 404");
    assert_eq!(err.status(), StatusCode::NOT_FOUND);

    let reloaded_attacker = Card::find(attacker_card.id)
        .await?
        .expect("attacker card should remain");
    assert_eq!(reloaded_attacker.column_id, attacker_col.id);
    assert_eq!(reloaded_attacker.position, 0);

    let reloaded_owner = Card::find(owner_card.id).await?.expect("owner card should remain");
    assert_eq!(reloaded_owner.column_id, owner_col.id);
    assert_eq!(reloaded_owner.position, 0);

    Ok(())
}

#[laravel::test]
async fn factories_and_user_boards_relation_work(_app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let board = Board::factory().for_(Board::user, &user).create().await?;
    let column = Column::factory().for_(Column::board, &board).create().await?;
    let card = Card::factory().for_(Card::column, &column).create().await?;

    assert_eq!(board.user_id, user.id);
    assert_eq!(column.board_id, board.id);
    assert_eq!(card.column_id, column.id);

    let boards = user.boards().get().await?;
    assert_eq!(boards.len(), 1);
    assert_eq!(boards[0].id, board.id);

    let standalone_card = Card::factory().create().await?;
    assert!(standalone_card.id > 0);

    let user_json = serde_json::to_string(&user)?;
    assert!(!user_json.contains("\"password\""));
    assert!(!user_json.contains("remember_token"));

    Ok(())
}
