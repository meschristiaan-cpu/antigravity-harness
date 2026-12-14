use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("tenants", |table| {
            table.id();
            table.string("name");
            table.string("timezone").default("Europe/Amsterdam");
            table.timestamp("archived_at").nullable();
            table.timestamps();
        })
        .await
}
