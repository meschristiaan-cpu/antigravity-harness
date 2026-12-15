use laravel::prelude::*;

use crate::actions;
use crate::http::handlers::boards;
use crate::models::User;

#[laravel::input]
#[validate(authenticated)]
pub struct MoveCard {
    #[validate(required)]
    pub column_id: u64,
    #[validate(required)]
    pub position: i64,
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    Params(card_id): Params<u64>,
    request: Request,
) -> laravel::Result<Redirect> {
    let (board, column, card) = actions::kanban::find_owned_card(&user, card_id).await?;
    let input: MoveCard = request.validate().await?;

    actions::kanban::move_card(&user, &board, &column, card, input.column_id, input.position).await?;

    Ok(redirect!(boards::show, board.id))
}
