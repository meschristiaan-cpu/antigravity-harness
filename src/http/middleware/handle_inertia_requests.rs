use laravel::inertia::{self, Props, props};
use laravel::prelude::*;
use serde::Serialize;

use crate::domain::identity::Role;
use crate::models::{Tenant, User};

pub struct HandleInertiaRequests;

#[derive(Serialize)]
struct SharedAuth {
    user: SharedUser,
    tenant: SharedTenant,
    permissions: SharedPermissions,
}

#[derive(Serialize)]
struct SharedUser {
    id: u64,
    name: String,
    email: String,
    role: Role,
}

#[derive(Serialize)]
struct SharedTenant {
    id: u64,
    name: String,
    timezone: String,
}

#[derive(Serialize)]
struct SharedPermissions {
    can_manage_companies: bool,
    can_manage_users: bool,
    can_manage_contracts: bool,
    can_manage_billing: bool,
    can_approve_visits: bool,
    can_roster: bool,
    can_manage_disputes: bool,
    is_client_scoped: bool,
}

impl SharedAuth {
    fn from_models(user: User, tenant: Tenant) -> Self {
        let role = user.role;

        Self {
            user: SharedUser {
                id: user.id,
                name: user.name,
                email: user.email,
                role,
            },
            tenant: SharedTenant {
                id: tenant.id,
                name: tenant.name,
                timezone: tenant.timezone,
            },
            permissions: SharedPermissions {
                can_manage_companies: role.can_manage_companies(),
                can_manage_users: role.can_manage_users(),
                can_manage_contracts: role.can_manage_contracts(),
                can_manage_billing: role.can_manage_billing(),
                can_approve_visits: role.can_approve_visits(),
                can_roster: role.can_roster(),
                can_manage_disputes: role.can_manage_disputes(),
                is_client_scoped: role.is_client_scoped(),
            },
        }
    }
}

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let auth = match request.user::<User>().await? {
            Some(user) if user.is_active() => match Tenant::find(user.tenant_id).await? {
                Some(tenant) if tenant.is_active() => Some(SharedAuth::from_models(user, tenant)),
                _ => None,
            },
            _ => None,
        };

        Ok(props! {
            name => laravel::config().app.name.clone(),
            status => request.session().ok().and_then(|session| session.get::<String>("status")),
            auth,
        })
    }

    fn configure(&self, config: inertia::Config) -> inertia::Config {
        config.encrypt_history(true)
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
