use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("users", |table| {
            table.foreign_id("tenant_id").constrained().restrict_on_delete();
            table.enumeration("role", ["tenant_admin", "planner", "cleaner", "client_contact"]);
            table.timestamp("deactivated_at").nullable();

            table.index(["tenant_id", "role"]);
        })
        .await
}
