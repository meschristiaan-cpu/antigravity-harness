use laravel::prelude::Enum;
use laravel::time::tz::TimeZone;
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
        matches!(self, Self::TenantAdmin)
    }

    pub fn can_manage_companies(&self) -> bool {
        matches!(self, Self::TenantAdmin)
    }

    pub fn can_manage_contracts(&self) -> bool {
        matches!(self, Self::TenantAdmin)
    }

    pub fn can_manage_billing(&self) -> bool {
        matches!(self, Self::TenantAdmin)
    }

    pub fn can_approve_visits(&self) -> bool {
        matches!(self, Self::TenantAdmin | Self::Planner)
    }

    pub fn can_roster(&self) -> bool {
        matches!(self, Self::TenantAdmin | Self::Planner)
    }

    pub fn can_manage_disputes(&self) -> bool {
        matches!(self, Self::TenantAdmin | Self::Planner)
    }

    pub fn is_client_scoped(&self) -> bool {
        matches!(self, Self::ClientContact)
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

pub fn validate_kvk(value: &str) -> Result<String, IdentityError> {
    let trimmed = value.trim();
    if trimmed.len() == 8 && trimmed.bytes().all(|byte| byte.is_ascii_digit()) {
        Ok(trimmed.to_owned())
    } else {
        Err(IdentityError::InvalidKvk)
    }
}

pub fn validate_btw_id(value: &str) -> Result<String, IdentityError> {
    let normalized = value.trim().to_ascii_uppercase();
    let bytes = normalized.as_bytes();
    if bytes.len() == 14
        && &bytes[0..2] == b"NL"
        && bytes[2..11].iter().all(u8::is_ascii_digit)
        && bytes[11] == b'B'
        && bytes[12..14].iter().all(u8::is_ascii_digit)
    {
        Ok(normalized)
    } else {
        Err(IdentityError::InvalidBtwId)
    }
}

pub fn validate_iban(value: &str) -> Result<String, IdentityError> {
    let mut normalized = String::with_capacity(value.len());
    for ch in value.chars() {
        if ch.is_ascii_whitespace() {
            continue;
        }
        if !ch.is_ascii_alphanumeric() {
            return Err(IdentityError::InvalidIban);
        }
        normalized.push(ch.to_ascii_uppercase());
    }

    let bytes = normalized.as_bytes();
    if !(15..=34).contains(&bytes.len())
        || !bytes[0].is_ascii_uppercase()
        || !bytes[1].is_ascii_uppercase()
        || !bytes[2].is_ascii_digit()
        || !bytes[3].is_ascii_digit()
    {
        return Err(IdentityError::InvalidIban);
    }

    let mut remainder: u32 = 0;
    for &byte in bytes[4..].iter().chain(&bytes[0..4]) {
        if byte.is_ascii_digit() {
            remainder = (remainder * 10 + u32::from(byte - b'0')) % 97;
        } else {
            let value = u32::from(byte - b'A' + 10);
            remainder = (remainder * 100 + value) % 97;
        }
    }

    if remainder == 1 {
        Ok(normalized)
    } else {
        Err(IdentityError::InvalidIban)
    }
}

pub fn validate_iana_timezone(value: &str) -> Result<String, IdentityError> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Err(IdentityError::InvalidTimezone);
    }

    let tz = TimeZone::get(trimmed).map_err(|_| IdentityError::InvalidTimezone)?;
    tz.iana_name().map(str::to_owned).ok_or(IdentityError::InvalidTimezone)
}

pub fn validate_payment_term_days(days: i32) -> Result<i32, IdentityError> {
    if (1..=90).contains(&days) {
        Ok(days)
    } else {
        Err(IdentityError::InvalidPaymentTermDays)
    }
}

pub fn ensure_can_deactivate_user(
    target_role: Role,
    target_already_deactivated: bool,
    active_tenant_admin_count: usize,
) -> Result<(), IdentityError> {
    if target_already_deactivated {
        return Ok(());
    }

    if target_role == Role::TenantAdmin && active_tenant_admin_count <= 1 {
        return Err(IdentityError::CannotDeactivateLastTenantAdmin);
    }

    Ok(())
}

pub fn ensure_can_archive_company(
    target_already_archived: bool,
    active_company_count: usize,
) -> Result<(), IdentityError> {
    if target_already_archived {
        return Ok(());
    }

    if active_company_count <= 1 {
        return Err(IdentityError::CannotArchiveLastActiveCompany);
    }

    Ok(())
}
