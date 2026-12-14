use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::prelude::*;

use crate::http::handlers::{
    auth, companies, company_archives, dashboard, registrations, team_users, user_deactivations, welcome,
};
use crate::http::middleware::ensure_active_user;

pub fn routes(route: &mut Router) {
    route.get("/", welcome::show);

    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/login", auth::show_login);
        route.post("/login", auth::login);
        route.get("/register", registrations::create);
        route.post("/register", registrations::store);
    });

    route.middleware((Authenticate, ensure_active_user)).group(|route| {
        route.post("/logout", auth::logout);
        route.get("/dashboard", dashboard::show);

        route.get("/companies", companies::index);
        route.post("/companies", companies::store);
        route.get("/companies/{company}", companies::show);
        route.post("/companies/{company}/archives", company_archives::store);

        route.get("/team", team_users::index);
        route.post("/team", team_users::store);
        route.get("/team/{user}", team_users::show);
        route.post("/team/{user}/deactivations", user_deactivations::store);
    });

    route.fallback(async || laravel::abort(404));
}
