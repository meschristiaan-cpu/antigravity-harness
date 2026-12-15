use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("columns", |table| {
            table.id();
            table
                .foreign_id("board_id")
                .constrained()
                .cascade_on_delete();
            table.string("name").length(80);
            table.big_integer("position");
            table.timestamps();

            table.index(["board_id", "position"]);
        })
        .await
}
