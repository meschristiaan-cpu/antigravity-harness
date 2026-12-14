use laravel::auth::Authenticated;
use laravel::inertia::{self, Page, props};

use crate::actions::identity::active_companies_count;
use crate::models::User;

#[laravel::auth::page(home)]
pub async fn show(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let active_companies_count = active_companies_count(user.tenant_id).await?;

    Ok(inertia::render("Dashboard", props! { active_companies_count }))
}
