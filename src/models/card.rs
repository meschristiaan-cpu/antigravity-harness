use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::Column;

#[model]
pub struct Card {
    pub id: u64,
    pub column_id: u64,
    pub title: String,
    pub description: Option<String>,
    pub position: i64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub column: BelongsTo<Column>,
}

#[factory(Card)]
pub struct CardFactory;

impl CardFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Card> {
        create!(Card {
            column: Column::factory(),
            title: fake.sentence(),
            description: None::<String>,
            position: 0_i64,
        })
    }
}
