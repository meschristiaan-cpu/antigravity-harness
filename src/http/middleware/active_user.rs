use laravel::auth::Auth;
use laravel::http::{Next, middleware};
use laravel::prelude::*;

use crate::http::handlers::auth;
use crate::models::{Tenant, User};

#[middleware]
pub async fn ensure_active_user(auth_guard: Auth<User>, request: Request, next: Next) -> laravel::Result<Response> {
    if let Some(user) = auth_guard.user().await? {
        let tenant_active = Tenant::find(user.tenant_id)
            .await?
            .is_some_and(|tenant| tenant.is_active());

        if !user.is_active() || !tenant_active {
            auth_guard.logout().await?;

            if request.wants_json() {
                laravel::abort!(401, "Niet geauthenticeerd.");
            }

            return Ok(redirect!(auth::show_login).into_response());
        }
    }

    Ok(next.run(request).await)
}
