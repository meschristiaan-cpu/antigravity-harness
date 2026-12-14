use laravel::auth::Authenticated;
use laravel::prelude::*;

use crate::actions::identity::{ActionError, archive_company};
use crate::http::handlers::companies;
use crate::models::{CompanyPolicy, User};

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Params(company_id): Params<u64>,
) -> laravel::Result<Redirect> {
    user.authorize(CompanyPolicy::view_any, ()).await?;

    archive_company(user.actor_scope(), company_id)
        .await
        .map_err(ActionError::into_laravel_error)?;

    Ok(redirect!(companies::index).with("status", "Bedrijf gearchiveerd."))
}
