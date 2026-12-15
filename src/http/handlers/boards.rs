use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::actions;
use crate::models::{Board, User};

#[laravel::input(fills = Board)]
#[validate(authenticated)]
pub struct StoreBoard {
    #[validate(required, max_length(100))]
    pub name: String,
}

#[laravel::input(fills = Board)]
#[validate(authenticated)]
pub struct UpdateBoard {
    #[validate(required, max_length(100))]
    pub name: String,
}

#[laravel::auth::page(home)]
pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let boards = actions::kanban::list_user_boards(&user).await?;

    Ok(inertia::render("Boards/Index", props! { boards }))
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<StoreBoard>,
) -> laravel::Result<Redirect> {
    let board = actions::kanban::create_board_with_defaults(&user, &input.name).await?;

    Ok(redirect!(show, board.id))
}

pub async fn show(Authenticated(user): Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Page> {
    let board = actions::kanban::find_owned_board(&user, id).await?;
    let (board, boards) = actions::kanban::load_board_view(&user, board).await?;

    Ok(inertia::render("Boards/Show", props! { board, boards }))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    Params(id): Params<u64>,
    request: Request,
) -> laravel::Result<Redirect> {
    let board = actions::kanban::find_owned_board(&user, id).await?;
    let input: UpdateBoard = request.validate().await?;

    actions::kanban::rename_board(board, &input.name).await?;

    Ok(redirect!(show, id))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let board = actions::kanban::find_owned_board(&user, id).await?;
    actions::kanban::delete_board(board).await?;

    Ok(redirect!(index))
}
