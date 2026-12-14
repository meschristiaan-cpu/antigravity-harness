use laravel::model::{Faker, HasMany, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::{Company, User};

#[model]
pub struct Tenant {
    pub id: u64,
    pub name: String,
    #[default]
    pub timezone: String,
    pub archived_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_many]
    pub companies: HasMany<Company>,
    #[has_many]
    pub users: HasMany<User>,
}

impl Tenant {
    pub fn is_active(&self) -> bool {
        self.archived_at.is_none()
    }
}

#[factory(Tenant)]
pub struct TenantFactory;

impl TenantFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Tenant> {
        create!(Tenant {
            name: fake.company(),
            timezone: "Europe/Amsterdam",
        })
    }

    pub fn with_timezone(self, timezone: impl Into<String>) -> Self {
        let timezone = timezone.into();
        self.state(move |tenant, _| tenant.timezone(&timezone))
    }

    pub fn archived(self) -> Self {
        self.state(|tenant, _| tenant.archived_at(laravel::now()))
    }
}
