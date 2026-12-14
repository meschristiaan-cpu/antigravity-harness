use laravel::auth::{Authenticatable, RememberToken};
use laravel::hash::PasswordHash;
use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::domain::identity::{ActorScope, Role};
use crate::models::Tenant;

#[model]
#[derive(Authenticatable)]
pub struct User {
    pub id: u64,
    pub tenant_id: u64,
    pub name: String,
    pub email: String,
    pub role: Role,
    pub email_verified_at: Option<Timestamp>,
    pub deactivated_at: Option<Timestamp>,
    #[serde(skip)]
    pub password: PasswordHash,
    #[serde(skip)]
    pub remember_token: Option<RememberToken>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,
}

impl User {
    pub fn is_active(&self) -> bool {
        self.deactivated_at.is_none()
    }

    pub fn actor_scope(&self) -> ActorScope {
        ActorScope::new(self.id, self.tenant_id, self.role)
    }
}

#[factory(User)]
pub struct UserFactory;

impl UserFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<User> {
        create!(User {
            tenant: Tenant::factory(),
            name: fake.name(),
            email: fake.unique().email(),
            role: Role::Cleaner,
            email_verified_at: laravel::now(),
            password: "password",
        })
    }

    pub fn for_tenant(self, tenant: &Tenant) -> Self {
        self.for_(User::tenant, tenant)
    }

    pub fn admin(self) -> Self {
        self.state(|user, _| user.role(Role::TenantAdmin))
    }

    pub fn planner(self) -> Self {
        self.state(|user, _| user.role(Role::Planner))
    }

    pub fn cleaner(self) -> Self {
        self.state(|user, _| user.role(Role::Cleaner))
    }

    pub fn client_contact(self) -> Self {
        self.state(|user, _| user.role(Role::ClientContact))
    }

    pub fn deactivated(self) -> Self {
        self.state(|user, _| user.deactivated_at(laravel::now()))
    }

    pub fn unverified(self) -> Self {
        self.state(|user, _| user.email_verified_at(None::<Timestamp>))
    }
}
