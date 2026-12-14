use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::Tenant;

#[model]
pub struct Company {
    pub id: u64,
    pub tenant_id: u64,
    pub name: String,
    pub kvk_number: String,
    pub btw_id: String,
    pub iban: String,
    #[default]
    pub default_payment_term_days: i32,
    pub archived_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,
}

impl Company {
    pub fn is_active(&self) -> bool {
        self.archived_at.is_none()
    }
}

#[factory(Company)]
pub struct CompanyFactory;

impl CompanyFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Company> {
        create!(Company {
            tenant: Tenant::factory(),
            name: format!("{} B.V.", fake.company()),
            kvk_number: format!("{:08}", fake.number(10_000_000..=99_999_999)),
            btw_id: format!("NL{:09}B01", fake.number(100_000_000..=999_999_999)),
            iban: "NL91ABNA0417164300",
            default_payment_term_days: 14,
        })
    }

    pub fn for_tenant(self, tenant: &Tenant) -> Self {
        self.for_(Company::tenant, tenant)
    }

    pub fn archived(self) -> Self {
        self.state(|company, _| company.archived_at(laravel::now()))
    }
}
