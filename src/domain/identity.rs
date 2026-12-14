use laravel::prelude::Enum;
use serde::{Deserialize, Serialize};
use thiserror::Error;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Role {
    TenantAdmin,
    Planner,
    Cleaner,
    ClientContact,
}

impl Role {
    pub fn can_manage_users(&self) -> bool {
        false
    }

    pub fn can_manage_companies(&self) -> bool {
        false
    }

    pub fn can_manage_contracts(&self) -> bool {
        false
    }

    pub fn can_manage_billing(&self) -> bool {
        false
    }

    pub fn can_approve_visits(&self) -> bool {
        false
    }

    pub fn can_roster(&self) -> bool {
        false
    }

    pub fn can_manage_disputes(&self) -> bool {
        false
    }

    pub fn is_client_scoped(&self) -> bool {
        false
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct ActorScope {
    pub user_id: u64,
    pub tenant_id: u64,
    pub role: Role,
}

impl ActorScope {
    pub const fn new(user_id: u64, tenant_id: u64, role: Role) -> Self {
        Self {
            user_id,
            tenant_id,
            role,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq, Error)]
pub enum IdentityError {
    #[error("KvK-nummer moet uit precies 8 cijfers bestaan.")]
    InvalidKvk,
    #[error("BTW-id moet het Nederlandse formaat NL123456789B01 hebben.")]
    InvalidBtwId,
    #[error("Voer een geldig IBAN-rekeningnummer in.")]
    InvalidIban,
    #[error("Voer een geldige IANA-tijdzone in (bijvoorbeeld Europe/Amsterdam).")]
    InvalidTimezone,
    #[error("Betalingstermijn moet tussen 1 en 90 dagen liggen.")]
    InvalidPaymentTermDays,
    #[error("De laatste actieve beheerder van deze organisatie kan niet worden gedeactiveerd.")]
    CannotDeactivateLastTenantAdmin,
    #[error("Het laatste actieve bedrijf van deze organisatie kan niet worden gearchiveerd.")]
    CannotArchiveLastActiveCompany,
}

pub fn validate_kvk(_value: &str) -> Result<String, IdentityError> {
    Err(IdentityError::InvalidKvk)
}

pub fn validate_btw_id(_value: &str) -> Result<String, IdentityError> {
    Err(IdentityError::InvalidBtwId)
}

pub fn validate_iban(_value: &str) -> Result<String, IdentityError> {
    Err(IdentityError::InvalidIban)
}

pub fn validate_iana_timezone(_value: &str) -> Result<String, IdentityError> {
    Err(IdentityError::InvalidTimezone)
}

pub fn validate_payment_term_days(_days: i32) -> Result<i32, IdentityError> {
    Err(IdentityError::InvalidPaymentTermDays)
}

pub fn ensure_can_deactivate_user(
    _target_role: Role,
    _target_already_deactivated: bool,
    _active_tenant_admin_count: usize,
) -> Result<(), IdentityError> {
    Err(IdentityError::CannotDeactivateLastTenantAdmin)
}

pub fn ensure_can_archive_company(
    _target_already_archived: bool,
    _active_company_count: usize,
) -> Result<(), IdentityError> {
    Err(IdentityError::CannotArchiveLastActiveCompany)
}
