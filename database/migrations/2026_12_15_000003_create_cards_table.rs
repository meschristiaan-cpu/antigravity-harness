use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("cards", |table| {
            table.id();
            table
                .foreign_id("column_id")
                .constrained()
                .cascade_on_delete();
            table.string("title").length(200);
            table.text("description").nullable();
            table.big_integer("position");
            table.timestamps();

            table.index(["column_id", "position"]);
        })
        .await
}
