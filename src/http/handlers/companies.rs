use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::actions::identity::{ActionError, CreateCompanyInput, create_company, find_company, list_companies};
use crate::models::{CompanyPolicy, User};

#[laravel::input]
#[validate(authorize(CompanyPolicy::create))]
pub struct StoreCompany {
    #[validate(required.message("Bedrijfsnaam is verplicht."), max_length(255))]
    pub name: String,
    #[validate(required.message("KvK-nummer is verplicht."))]
    pub kvk_number: String,
    #[validate(required.message("BTW-id is verplicht."))]
    pub btw_id: String,
    #[validate(required.message("IBAN is verplicht."))]
    pub iban: String,
    pub default_payment_term_days: Option<i32>,
}

pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    user.authorize(CompanyPolicy::view_any, ()).await?;

    let companies = list_companies(user.actor_scope())
        .await
        .map_err(ActionError::into_laravel_error)?;

    Ok(inertia::render("Companies/Index", props! { companies }))
}

pub async fn show(Authenticated(user): Authenticated<User>, Params(company_id): Params<u64>) -> laravel::Result<Page> {
    user.authorize(CompanyPolicy::view_any, ()).await?;

    let company = find_company(user.actor_scope(), company_id)
        .await
        .map_err(ActionError::into_laravel_error)?;

    Ok(inertia::render("Companies/Show", props! { company }))
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(form): Valid<StoreCompany>,
) -> laravel::Result<Redirect> {
    create_company(
        user.actor_scope(),
        CreateCompanyInput {
            name: form.name,
            kvk_number: form.kvk_number,
            btw_id: form.btw_id,
            iban: form.iban,
            default_payment_term_days: form.default_payment_term_days,
        },
    )
    .await
    .map_err(ActionError::into_laravel_error)?;

    Ok(redirect!(index).with("status", "Bedrijf toegevoegd."))
}
