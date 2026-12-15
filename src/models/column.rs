use laravel::model::{BelongsTo, Faker, HasMany, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::{Board, Card};

#[model]
pub struct Column {
    pub id: u64,
    pub board_id: u64,
    pub name: String,
    pub position: i64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub board: BelongsTo<Board>,
    #[has_many]
    pub cards: HasMany<Card>,
}

#[factory(Column)]
pub struct ColumnFactory;

impl ColumnFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Column> {
        create!(Column {
            board: Board::factory(),
            name: fake.words(2),
            position: 0_i64,
        })
    }
}
