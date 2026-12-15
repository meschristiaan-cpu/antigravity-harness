use laravel::auth::policy;
use laravel::model::{BelongsTo, Faker, HasMany, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::{Column, User};

#[model]
pub struct Board {
    pub id: u64,
    pub user_id: u64,
    pub name: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub user: BelongsTo<User>,
    #[has_many]
    pub columns: HasMany<Column>,
}

pub struct BoardPolicy;

#[policy]
impl BoardPolicy {
    pub fn manage(user: &User, board: &Board) -> bool {
        board.user_id == user.id
    }
}

#[factory(Board)]
pub struct BoardFactory;

impl BoardFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Board> {
        create!(Board {
            user: User::factory(),
            name: fake.words(2),
        })
    }
}
