use laravel::db;
use laravel::hash::{self, Password};
use laravel::model::{create, update};
use laravel::validation::InvalidInput;
use thiserror::Error;

use crate::domain::identity::{
    ActorScope, Role, ensure_can_archive_company, ensure_can_deactivate_user, validate_btw_id, validate_iana_timezone,
    validate_iban, validate_kvk, validate_payment_term_days,
};
use crate::models::{Company, Tenant, User};

const DEFAULT_TIMEZONE: &str = "Europe/Amsterdam";
const DEFAULT_PAYMENT_TERM_DAYS: i32 = 14;
const MAX_BCRYPT_PASSWORD_BYTES: usize = 72;

#[derive(Debug, Error)]
pub enum ActionError {
    #[error("{message}")]
    Validation { field: &'static str, message: String },
    #[error("Je hebt geen toestemming voor deze actie.")]
    Forbidden,
    #[error("Niet gevonden.")]
    NotFound,
    #[error("{0}")]
    Framework(laravel::Error),
}

impl From<laravel::Error> for ActionError {
    fn from(error: laravel::Error) -> Self {
        Self::Framework(error)
    }
}

impl ActionError {
    pub fn validation(field: &'static str, message: impl Into<String>) -> Self {
        Self::Validation {
            field,
            message: message.into(),
        }
    }

    pub fn into_laravel_error(self) -> laravel::Error {
        match self {
            Self::Validation { field, message } => {
                let mut errors = InvalidInput::new();
                errors.add(field, message);
                errors.into()
            }
            Self::Forbidden => laravel::abort_with(403, "Je hebt geen toestemming voor deze actie."),
            Self::NotFound => laravel::abort(404),
            Self::Framework(error) => error,
        }
    }
}

pub type ActionResult<T> = Result<T, ActionError>;

#[derive(Debug)]
pub struct RegisterTenantInput {
    pub tenant_name: String,
    pub timezone: Option<String>,
    pub company_name: String,
    pub kvk_number: String,
    pub btw_id: String,
    pub iban: String,
    pub default_payment_term_days: Option<i32>,
    pub admin_name: String,
    pub admin_email: String,
    pub admin_password: Password,
}

#[derive(Clone, Debug)]
pub struct RegisteredTenant {
    pub tenant: Tenant,
    pub company: Company,
    pub admin: User,
}

#[derive(Clone, Debug)]
pub struct CreateCompanyInput {
    pub name: String,
    pub kvk_number: String,
    pub btw_id: String,
    pub iban: String,
    pub default_payment_term_days: Option<i32>,
}

#[derive(Debug)]
pub struct CreateTeamUserInput {
    pub name: String,
    pub email: String,
    pub role: Role,
    pub password: Password,
}

#[derive(Debug, Error)]
enum TxAbort {
    #[error("{message}")]
    Validation { field: &'static str, message: String },
    #[error("not found")]
    NotFound,
}

pub async fn register_tenant(input: RegisterTenantInput) -> ActionResult<RegisteredTenant> {
    let tenant_name = require_non_empty(&input.tenant_name, "tenant_name", "Organisatienaam is verplicht.")?;
    let timezone = match input.timezone.as_deref() {
        Some(value) => {
            validate_iana_timezone(value).map_err(|err| ActionError::validation("timezone", err.to_string()))?
        }
        None => DEFAULT_TIMEZONE.to_owned(),
    };
    let company_name = require_non_empty(&input.company_name, "company_name", "Bedrijfsnaam is verplicht.")?;
    let kvk_number =
        validate_kvk(&input.kvk_number).map_err(|err| ActionError::validation("kvk_number", err.to_string()))?;
    let btw_id = validate_btw_id(&input.btw_id).map_err(|err| ActionError::validation("btw_id", err.to_string()))?;
    let iban = validate_iban(&input.iban).map_err(|err| ActionError::validation("iban", err.to_string()))?;
    let default_payment_term_days =
        validate_payment_term_days(input.default_payment_term_days.unwrap_or(DEFAULT_PAYMENT_TERM_DAYS))
            .map_err(|err| ActionError::validation("default_payment_term_days", err.to_string()))?;
    let admin_name = require_non_empty(&input.admin_name, "name", "Naam is verplicht.")?;
    let admin_email = normalize_email(&input.admin_email)?;
    validate_password(&input.admin_password)?;

    let password = hash::make(&input.admin_password).await?;

    let result = db::transaction(async |_tx| {
        let tenant = create!(Tenant {
            name: tenant_name,
            timezone,
        })
        .await?;

        let company = create!(Company {
            tenant: &tenant,
            name: company_name,
            kvk_number,
            btw_id,
            iban,
            default_payment_term_days,
        })
        .await?;

        let admin = match create!(User {
            tenant: &tenant,
            name: admin_name,
            email: admin_email,
            role: Role::TenantAdmin,
            password,
        })
        .await
        {
            Ok(user) => user,
            Err(error) if db::is_unique_violation(&error) => {
                return Err(TxAbort::Validation {
                    field: "email",
                    message: "Dit e-mailadres is al in gebruik.".to_owned(),
                }
                .into());
            }
            Err(error) => return Err(error),
        };

        Ok(RegisteredTenant { tenant, company, admin })
    })
    .await;

    result.map_err(map_tx_error)
}

pub async fn list_companies(actor: ActorScope) -> ActionResult<Vec<Company>> {
    ensure_can_manage_companies(actor)?;

    let companies = Company::query()
        .filter(Company::tenant_id.eq(actor.tenant_id))
        .order_by(Company::id)
        .get()
        .await?;

    Ok(companies)
}

pub async fn find_company(actor: ActorScope, company_id: u64) -> ActionResult<Company> {
    ensure_can_manage_companies(actor)?;

    Company::query()
        .filter(Company::tenant_id.eq(actor.tenant_id) & Company::id.eq(company_id))
        .first()
        .await?
        .ok_or(ActionError::NotFound)
}

pub async fn create_company(actor: ActorScope, input: CreateCompanyInput) -> ActionResult<Company> {
    ensure_can_manage_companies(actor)?;

    let name = require_non_empty(&input.name, "name", "Bedrijfsnaam is verplicht.")?;
    let kvk_number =
        validate_kvk(&input.kvk_number).map_err(|err| ActionError::validation("kvk_number", err.to_string()))?;
    let btw_id = validate_btw_id(&input.btw_id).map_err(|err| ActionError::validation("btw_id", err.to_string()))?;
    let iban = validate_iban(&input.iban).map_err(|err| ActionError::validation("iban", err.to_string()))?;
    let default_payment_term_days =
        validate_payment_term_days(input.default_payment_term_days.unwrap_or(DEFAULT_PAYMENT_TERM_DAYS))
            .map_err(|err| ActionError::validation("default_payment_term_days", err.to_string()))?;

    let company = create!(Company {
        tenant_id: actor.tenant_id,
        name,
        kvk_number,
        btw_id,
        iban,
        default_payment_term_days,
    })
    .await?;

    Ok(company)
}

pub async fn archive_company(actor: ActorScope, company_id: u64) -> ActionResult<Company> {
    ensure_can_manage_companies(actor)?;

    let result = db::transaction(async |_tx| {
        let Some(mut company) = Company::query()
            .filter(Company::tenant_id.eq(actor.tenant_id) & Company::id.eq(company_id))
            .first()
            .await?
        else {
            return Err(TxAbort::NotFound.into());
        };

        let active_count = Company::query()
            .filter(Company::tenant_id.eq(actor.tenant_id) & Company::archived_at.is_null())
            .count()
            .await?;

        if let Err(err) = ensure_can_archive_company(
            !company.is_active(),
            usize::try_from(active_count).unwrap_or(usize::MAX),
        ) {
            return Err(TxAbort::Validation {
                field: "company",
                message: err.to_string(),
            }
            .into());
        }

        if company.is_active() {
            update!(company {
                archived_at: laravel::now(),
            })
            .await?;
        }

        Ok(company)
    })
    .await;

    result.map_err(map_tx_error)
}

pub async fn list_team_users(actor: ActorScope) -> ActionResult<Vec<User>> {
    ensure_can_manage_users(actor)?;

    let users = User::query()
        .filter(User::tenant_id.eq(actor.tenant_id))
        .order_by(User::id)
        .get()
        .await?;

    Ok(users)
}

pub async fn find_team_user(actor: ActorScope, user_id: u64) -> ActionResult<User> {
    ensure_can_manage_users(actor)?;

    User::query()
        .filter(User::tenant_id.eq(actor.tenant_id) & User::id.eq(user_id))
        .first()
        .await?
        .ok_or(ActionError::NotFound)
}

pub async fn create_team_user(actor: ActorScope, input: CreateTeamUserInput) -> ActionResult<User> {
    ensure_can_manage_users(actor)?;

    let name = require_non_empty(&input.name, "name", "Naam is verplicht.")?;
    let email = normalize_email(&input.email)?;
    validate_password(&input.password)?;

    if User::query().filter(User::email.eq(&email)).exists().await? {
        return Err(ActionError::validation("email", "Dit e-mailadres is al in gebruik."));
    }

    let password = hash::make(&input.password).await?;

    match create!(User {
        tenant_id: actor.tenant_id,
        name,
        email,
        role: input.role,
        password,
    })
    .await
    {
        Ok(user) => Ok(user),
        Err(error) if db::is_unique_violation(&error) => {
            Err(ActionError::validation("email", "Dit e-mailadres is al in gebruik."))
        }
        Err(error) => Err(ActionError::Framework(error)),
    }
}

pub async fn deactivate_user(actor: ActorScope, user_id: u64) -> ActionResult<User> {
    ensure_can_manage_users(actor)?;

    let result = db::transaction(async |_tx| {
        let Some(mut target) = User::query()
            .filter(User::tenant_id.eq(actor.tenant_id) & User::id.eq(user_id))
            .first()
            .await?
        else {
            return Err(TxAbort::NotFound.into());
        };

        let active_admins = User::query()
            .filter(
                User::tenant_id.eq(actor.tenant_id) & User::role.eq(Role::TenantAdmin) & User::deactivated_at.is_null(),
            )
            .count()
            .await?;

        if let Err(err) = ensure_can_deactivate_user(
            target.role,
            !target.is_active(),
            usize::try_from(active_admins).unwrap_or(usize::MAX),
        ) {
            return Err(TxAbort::Validation {
                field: "user",
                message: err.to_string(),
            }
            .into());
        }

        if target.is_active() {
            update!(target {
                deactivated_at: laravel::now(),
            })
            .await?;
        }

        Ok(target)
    })
    .await;

    result.map_err(map_tx_error)
}

pub async fn active_companies_count(tenant_id: u64) -> laravel::Result<u64> {
    Company::query()
        .filter(Company::tenant_id.eq(tenant_id) & Company::archived_at.is_null())
        .count()
        .await
}

fn ensure_can_manage_companies(actor: ActorScope) -> ActionResult<()> {
    if actor.role.can_manage_companies() {
        Ok(())
    } else {
        Err(ActionError::Forbidden)
    }
}

fn ensure_can_manage_users(actor: ActorScope) -> ActionResult<()> {
    if actor.role.can_manage_users() {
        Ok(())
    } else {
        Err(ActionError::Forbidden)
    }
}

fn require_non_empty(value: &str, field: &'static str, message: &str) -> ActionResult<String> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        Err(ActionError::validation(field, message))
    } else {
        Ok(trimmed.to_owned())
    }
}

fn normalize_email(value: &str) -> ActionResult<String> {
    let normalized = value.trim().to_ascii_lowercase();
    if normalized.is_empty() || !normalized.contains('@') {
        return Err(ActionError::validation("email", "Voer een geldig e-mailadres in."));
    }

    Ok(normalized)
}

fn validate_password(password: &Password) -> ActionResult<()> {
    let raw = password.as_str();
    if raw.is_empty() {
        return Err(ActionError::validation("password", "Wachtwoord is verplicht."));
    }
    if raw.len() > MAX_BCRYPT_PASSWORD_BYTES {
        return Err(ActionError::validation(
            "password",
            "Wachtwoord mag maximaal 72 tekens bevatten.",
        ));
    }

    Ok(())
}

fn map_tx_error(error: laravel::Error) -> ActionError {
    if let Some(abort) = error.downcast_ref::<TxAbort>() {
        return match abort {
            TxAbort::Validation { field, message } => ActionError::Validation {
                field,
                message: message.clone(),
            },
            TxAbort::NotFound => ActionError::NotFound,
        };
    }

    ActionError::Framework(error)
}
