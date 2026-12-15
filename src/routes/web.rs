use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::prelude::*;

use crate::http::handlers::{boards, card_moves, cards, columns, registrations, sessions, welcome};

pub fn routes(route: &mut Router) {
    route.get("/", welcome::show);

    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/login", sessions::create);
        route.post("/login", sessions::store);
        route.get("/register", registrations::create);
        route.post("/register", registrations::store);
    });

    route.middleware(Authenticate).group(|route| {
        route.post("/logout", sessions::destroy);

        route.get("/boards", boards::index);
        route.post("/boards", boards::store);
        route.get("/boards/{board}", boards::show);
        route.patch("/boards/{board}", boards::update);
        route.delete("/boards/{board}", boards::destroy);

        route.post("/boards/{board}/columns", columns::store);
        route.patch("/columns/{column}", columns::update);
        route.delete("/columns/{column}", columns::destroy);

        route.post("/columns/{column}/cards", cards::store);
        route.patch("/cards/{card}", cards::update);
        route.delete("/cards/{card}", cards::destroy);
        route.patch("/cards/{card}/move", card_moves::update);
    });

    route.fallback(async || laravel::abort(404));
}
