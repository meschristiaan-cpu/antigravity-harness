use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("companies", |table| {
            table.id();
            table.foreign_id("tenant_id").constrained().restrict_on_delete();
            table.string("name");
            table.string("kvk_number").length(8);
            table.string("btw_id").length(14);
            table.string("iban").length(34);
            table.integer("default_payment_term_days").default(14);
            table.timestamp("archived_at").nullable();
            table.timestamps();

            table.index(["tenant_id", "archived_at"]);
        })
        .await
}
