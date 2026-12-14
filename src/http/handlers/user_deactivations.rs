use laravel::auth::Authenticated;
use laravel::prelude::*;

use crate::actions::identity::{ActionError, deactivate_user};
use crate::http::handlers::team_users;
use crate::models::{User, UserPolicy};

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Params(member_id): Params<u64>,
) -> laravel::Result<Redirect> {
    user.authorize(UserPolicy::view_any, ()).await?;

    deactivate_user(user.actor_scope(), member_id)
        .await
        .map_err(ActionError::into_laravel_error)?;

    Ok(redirect!(team_users::index).with("status", "Teamlid gedeactiveerd."))
}
