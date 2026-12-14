use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::inertia::{self, Inertia, Page, props};
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::{ValidRequest, invalid};

use crate::http::handlers::dashboard;
use crate::models::{Tenant, User};

#[laravel::input]
#[validate(anyone)]
pub struct Login {
    #[transform(lowercase)]
    #[validate(
        required.message("E-mailadres is verplicht."),
        email.message("Voer een geldig e-mailadres in."),
    )]
    pub email: String,
    #[validate(required.message("Wachtwoord is verplicht."))]
    pub password: Password,
    #[serde(default)]
    pub remember: bool,
}

#[laravel::auth::page(login)]
pub async fn show_login() -> Page {
    inertia::render("Auth/Login", props! {})
}

pub async fn login(auth: Auth<User>, form: ValidRequest<Login>) -> laravel::Result<Redirect> {
    let limit = Limit::per_minute(5);
    let key = format!("login:{}|{}", form.email, form.request().ip());

    rate_limit::check(&key, limit).await??;

    let Some(user) = auth.validate(&form.email, &form.password).await? else {
        rate_limit::hit(&key, limit).await?;
        invalid!(email => "Deze inloggegevens komen niet overeen met onze gegevens.");
    };

    let tenant_active = Tenant::find(user.tenant_id)
        .await?
        .is_some_and(|tenant| tenant.is_active());

    if !user.is_active() || !tenant_active {
        rate_limit::hit(&key, limit).await?;
        invalid!(email => "Dit account is gedeactiveerd. Neem contact op met je beheerder.");
    }

    rate_limit::clear(&key).await?;
    auth.login(&user).remember(form.remember).await?;

    Ok(Redirect::intended(dashboard::show, ()))
}

pub async fn logout(auth: Auth<User>, inertia: Inertia) -> laravel::Result<Redirect> {
    auth.logout().await?;
    inertia.clear_history();

    Ok(redirect!(show_login))
}
