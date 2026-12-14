use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::actions::identity::{ActionError, RegisterTenantInput, register_tenant};
use crate::http::handlers::dashboard;
use crate::models::User;

#[laravel::input]
#[validate(anyone)]
pub struct RegisterTenant {
    #[validate(required.message("Organisatienaam is verplicht."), max_length(255))]
    pub tenant_name: String,
    pub timezone: Option<String>,
    #[validate(required.message("Bedrijfsnaam is verplicht."), max_length(255))]
    pub company_name: String,
    #[validate(required.message("KvK-nummer is verplicht."))]
    pub kvk_number: String,
    #[validate(required.message("BTW-id is verplicht."))]
    pub btw_id: String,
    #[validate(required.message("IBAN is verplicht."))]
    pub iban: String,
    pub default_payment_term_days: Option<i32>,
    #[validate(required.message("Naam is verplicht."), max_length(255))]
    pub name: String,
    #[transform(lowercase)]
    #[validate(
        required.message("E-mailadres is verplicht."),
        email.message("Voer een geldig e-mailadres in."),
    )]
    pub email: String,
    #[validate(
        required.message("Wachtwoord is verplicht."),
        password,
        confirmed.message("De wachtwoordbevestiging komt niet overeen."),
    )]
    pub password: Password,
}

pub async fn create() -> Page {
    inertia::render("Auth/Register", props! {})
}

pub async fn store(auth: Auth<User>, Valid(form): Valid<RegisterTenant>) -> laravel::Result<Redirect> {
    let registered = register_tenant(RegisterTenantInput {
        tenant_name: form.tenant_name,
        timezone: form.timezone,
        company_name: form.company_name,
        kvk_number: form.kvk_number,
        btw_id: form.btw_id,
        iban: form.iban,
        default_payment_term_days: form.default_payment_term_days,
        admin_name: form.name,
        admin_email: form.email,
        admin_password: form.password,
    })
    .await
    .map_err(ActionError::into_laravel_error)?;

    auth.login(&registered.admin).await?;

    Ok(redirect!(dashboard::show).with("status", "Organisatie en beheerderaccount aangemaakt."))
}
