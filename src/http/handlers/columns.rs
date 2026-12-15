use laravel::prelude::*;

use crate::actions;
use crate::http::handlers::boards;
use crate::models::{Column, User};

#[laravel::input(fills = Column)]
#[validate(authenticated)]
pub struct StoreColumn {
    #[validate(required, max_length(80))]
    pub name: String,
}

#[laravel::input(fills = Column)]
#[validate(authenticated)]
pub struct UpdateColumn {
    #[validate(required, max_length(80))]
    pub name: String,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Params(board_id): Params<u64>,
    request: Request,
) -> laravel::Result<Redirect> {
    let board = actions::kanban::find_owned_board(&user, board_id).await?;
    let input: StoreColumn = request.validate().await?;

    actions::kanban::create_column(&board, &input.name).await?;

    Ok(redirect!(boards::show, board.id))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    Params(column_id): Params<u64>,
    request: Request,
) -> laravel::Result<Redirect> {
    let (board, column) = actions::kanban::find_owned_column(&user, column_id).await?;
    let input: UpdateColumn = request.validate().await?;

    actions::kanban::rename_column(column, &input.name).await?;

    Ok(redirect!(boards::show, board.id))
}

pub async fn destroy(
    Authenticated(user): Authenticated<User>,
    Params(column_id): Params<u64>,
) -> laravel::Result<Redirect> {
    let (board, column) = actions::kanban::find_owned_column(&user, column_id).await?;
    actions::kanban::delete_column(column).await?;

    Ok(redirect!(boards::show, board.id))
}
