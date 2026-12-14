use laravel::auth::Authenticated;
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::actions::identity::{ActionError, CreateTeamUserInput, create_team_user, find_team_user, list_team_users};
use crate::domain::identity::Role;
use crate::models::{User, UserPolicy};

#[laravel::input]
#[validate(authorize(UserPolicy::create))]
pub struct StoreTeamUser {
    #[validate(required.message("Naam is verplicht."), max_length(255))]
    pub name: String,
    #[transform(lowercase)]
    #[validate(
        required.message("E-mailadres is verplicht."),
        email.message("Voer een geldig e-mailadres in."),
    )]
    pub email: String,
    pub role: Role,
    #[validate(required.message("Wachtwoord is verplicht."), password)]
    pub password: Password,
}

pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    user.authorize(UserPolicy::view_any, ()).await?;

    let users = list_team_users(user.actor_scope())
        .await
        .map_err(ActionError::into_laravel_error)?;

    Ok(inertia::render("Team/Index", props! { users }))
}

pub async fn show(Authenticated(user): Authenticated<User>, Params(member_id): Params<u64>) -> laravel::Result<Page> {
    user.authorize(UserPolicy::view_any, ()).await?;

    let member = find_team_user(user.actor_scope(), member_id)
        .await
        .map_err(ActionError::into_laravel_error)?;

    Ok(inertia::render("Team/Show", props! { member }))
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<StoreTeamUser>,
) -> laravel::Result<Redirect> {
    create_team_user(
        user.actor_scope(),
        CreateTeamUserInput {
            name: form.name,
            email: form.email,
            role: form.role,
            password: form.password,
        },
    )
    .await
    .map_err(ActionError::into_laravel_error)?;

    Ok(redirect!(index).with("status", "Teamlid toegevoegd."))
}
