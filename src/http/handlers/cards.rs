use laravel::prelude::*;

use crate::actions;
use crate::http::handlers::boards;
use crate::models::{Card, User};

#[laravel::input(fills = Card)]
#[validate(authenticated)]
pub struct StoreCard {
    #[validate(required, max_length(200))]
    pub title: String,
    #[validate(max_length(2000))]
    pub description: Option<String>,
}

#[laravel::input(fills = Card)]
#[validate(authenticated)]
pub struct UpdateCard {
    #[validate(required, max_length(200))]
    pub title: String,
    #[validate(max_length(2000))]
    pub description: Option<String>,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Params(column_id): Params<u64>,
    request: Request,
) -> laravel::Result<Redirect> {
    let (board, column) = actions::kanban::find_owned_column(&user, column_id).await?;
    let input: StoreCard = request.validate().await?;

    actions::kanban::create_card(&column, &input.title, input.description.as_deref()).await?;

    Ok(redirect!(boards::show, board.id))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    Params(card_id): Params<u64>,
    request: Request,
) -> laravel::Result<Redirect> {
    let (board, _column, card) = actions::kanban::find_owned_card(&user, card_id).await?;
    let input: UpdateCard = request.validate().await?;

    actions::kanban::update_card(card, &input.title, input.description.as_deref()).await?;

    Ok(redirect!(boards::show, board.id))
}

pub async fn destroy(
    Authenticated(user): Authenticated<User>,
    Params(card_id): Params<u64>,
) -> laravel::Result<Redirect> {
    let (board, _column, card) = actions::kanban::find_owned_card(&user, card_id).await?;
    actions::kanban::delete_card(card).await?;

    Ok(redirect!(boards::show, board.id))
}
