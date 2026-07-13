#![no_std]

use soroban_sdk::{
    contract, contractclient, contracterror, contractevent, contractimpl, contracttype, Address,
    Env, String, Vec,
};

const MAX_PROJECT_REFERENCE_LENGTH: u32 = 128;
const MAX_FEEDBACK_LENGTH: u32 = 500;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum BadgeLevel {
    New,
    Rising,
    Trusted,
    TopRated,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct BadgeProfile {
    pub freelancer: Address,
    pub total_kudos: u32,
    pub rating_sum: u32,
    pub average_rating_x100: u32,
    pub level: BadgeLevel,
    pub updated_at: u64,
}

#[contractclient(name = "KudosBadgeClient")]
pub trait KudosBadgeInterface {
    fn get_authorized_caller(env: Env) -> Address;

    fn record_kudos(env: Env, freelancer: Address, rating: u32) -> BadgeProfile;
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct KudosRecord {
    pub id: u64,
    pub client: Address,
    pub freelancer: Address,
    pub rating: u32,
    pub project_reference: String,
    pub feedback: String,
    pub created_at: u64,
    pub verified: bool,
    pub badge_total_kudos: u32,
    pub badge_average_rating_x100: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct FreelancerStats {
    pub total_kudos: u32,
    pub rating_sum: u32,
    pub average_rating_x100: u32,
    pub verified_kudos: u32,
}

#[contractevent(topics = ["kudos", "publish"])]
pub struct KudosPublished {
    pub id: u64,
    pub client: Address,
    pub freelancer: Address,
    pub rating: u32,
}

#[contractevent(topics = ["kudos", "verify"])]
pub struct KudosVerified {
    pub id: u64,
    pub admin: Address,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Initialized,
    Admin,
    BadgeContract,
    NextId,
    Record(u64),
    FreelancerIds(Address),
    ClientIds(Address),
    FreelancerStats(Address),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum KudosError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    InvalidBadgeContract = 3,
    InvalidRating = 4,
    SameParticipant = 5,
    EmptyProjectReference = 6,
    ProjectReferenceTooLong = 7,
    EmptyFeedback = 8,
    FeedbackTooLong = 9,
    ArithmeticOverflow = 10,
    KudosNotFound = 11,
    AlreadyVerified = 12,
}

#[contract]
pub struct ClientKudos;

fn require_initialized(env: &Env) -> Result<(), KudosError> {
    if env.storage().instance().has(&DataKey::Initialized) {
        Ok(())
    } else {
        Err(KudosError::NotInitialized)
    }
}

fn read_admin(env: &Env) -> Result<Address, KudosError> {
    require_initialized(env)?;

    env.storage()
        .instance()
        .get(&DataKey::Admin)
        .ok_or(KudosError::NotInitialized)
}

fn read_badge_contract(env: &Env) -> Result<Address, KudosError> {
    require_initialized(env)?;

    env.storage()
        .instance()
        .get(&DataKey::BadgeContract)
        .ok_or(KudosError::NotInitialized)
}

fn read_record(env: &Env, id: u64) -> Result<KudosRecord, KudosError> {
    env.storage()
        .persistent()
        .get(&DataKey::Record(id))
        .ok_or(KudosError::KudosNotFound)
}

fn read_freelancer_stats(env: &Env, freelancer: &Address) -> FreelancerStats {
    env.storage()
        .persistent()
        .get(&DataKey::FreelancerStats(freelancer.clone()))
        .unwrap_or(FreelancerStats {
            total_kudos: 0,
            rating_sum: 0,
            average_rating_x100: 0,
            verified_kudos: 0,
        })
}

fn append_id(env: &Env, key: DataKey, id: u64) {
    let mut ids: Vec<u64> = env
        .storage()
        .persistent()
        .get(&key)
        .unwrap_or(Vec::new(env));

    ids.push_back(id);

    env.storage().persistent().set(&key, &ids);
}

fn records_from_ids(env: &Env, ids: Vec<u64>) -> Vec<KudosRecord> {
    let mut records = Vec::new(env);

    for id in ids.iter() {
        if let Some(record) = env
            .storage()
            .persistent()
            .get::<DataKey, KudosRecord>(&DataKey::Record(id))
        {
            records.push_back(record);
        }
    }

    records
}

#[contractimpl]
impl ClientKudos {
    pub fn initialize(env: Env, admin: Address, badge_contract: Address) -> Result<(), KudosError> {
        if env.storage().instance().has(&DataKey::Initialized) {
            return Err(KudosError::AlreadyInitialized);
        }

        admin.require_auth();

        let expected_caller = env.current_contract_address();

        let configured_caller =
            KudosBadgeClient::new(&env, &badge_contract).get_authorized_caller();

        if configured_caller != expected_caller {
            return Err(KudosError::InvalidBadgeContract);
        }

        env.storage().instance().set(&DataKey::Initialized, &true);

        env.storage().instance().set(&DataKey::Admin, &admin);

        env.storage()
            .instance()
            .set(&DataKey::BadgeContract, &badge_contract);

        env.storage().instance().set(&DataKey::NextId, &1_u64);

        Ok(())
    }

    pub fn publish_kudos(
        env: Env,
        client: Address,
        freelancer: Address,
        rating: u32,
        project_reference: String,
        feedback: String,
    ) -> Result<KudosRecord, KudosError> {
        require_initialized(&env)?;

        client.require_auth();

        if client == freelancer {
            return Err(KudosError::SameParticipant);
        }

        if !(1..=5).contains(&rating) {
            return Err(KudosError::InvalidRating);
        }

        if project_reference.is_empty() {
            return Err(KudosError::EmptyProjectReference);
        }

        if project_reference.len() > MAX_PROJECT_REFERENCE_LENGTH {
            return Err(KudosError::ProjectReferenceTooLong);
        }

        if feedback.is_empty() {
            return Err(KudosError::EmptyFeedback);
        }

        if feedback.len() > MAX_FEEDBACK_LENGTH {
            return Err(KudosError::FeedbackTooLong);
        }

        let id: u64 = env
            .storage()
            .instance()
            .get(&DataKey::NextId)
            .ok_or(KudosError::NotInitialized)?;

        let next_id = id.checked_add(1).ok_or(KudosError::ArithmeticOverflow)?;

        let badge_contract = read_badge_contract(&env)?;

        let badge_profile =
            KudosBadgeClient::new(&env, &badge_contract).record_kudos(&freelancer, &rating);

        let record = KudosRecord {
            id,
            client: client.clone(),
            freelancer: freelancer.clone(),
            rating,
            project_reference,
            feedback,
            created_at: env.ledger().timestamp(),
            verified: false,
            badge_total_kudos: badge_profile.total_kudos,
            badge_average_rating_x100: badge_profile.average_rating_x100,
        };

        env.storage()
            .persistent()
            .set(&DataKey::Record(id), &record);

        append_id(&env, DataKey::FreelancerIds(freelancer.clone()), id);

        append_id(&env, DataKey::ClientIds(client.clone()), id);

        let mut stats = read_freelancer_stats(&env, &freelancer);

        stats.total_kudos = stats
            .total_kudos
            .checked_add(1)
            .ok_or(KudosError::ArithmeticOverflow)?;

        stats.rating_sum = stats
            .rating_sum
            .checked_add(rating)
            .ok_or(KudosError::ArithmeticOverflow)?;

        let scaled_sum = stats
            .rating_sum
            .checked_mul(100)
            .ok_or(KudosError::ArithmeticOverflow)?;

        stats.average_rating_x100 = scaled_sum / stats.total_kudos;

        env.storage()
            .persistent()
            .set(&DataKey::FreelancerStats(freelancer.clone()), &stats);

        env.storage().instance().set(&DataKey::NextId, &next_id);

        KudosPublished {
            id,
            client,
            freelancer,
            rating,
        }
        .publish(&env);

        Ok(record)
    }

    pub fn verify_kudos(env: Env, id: u64) -> Result<KudosRecord, KudosError> {
        let admin = read_admin(&env)?;

        admin.require_auth();

        let mut record = read_record(&env, id)?;

        if record.verified {
            return Err(KudosError::AlreadyVerified);
        }

        record.verified = true;

        env.storage()
            .persistent()
            .set(&DataKey::Record(id), &record);

        let mut stats = read_freelancer_stats(&env, &record.freelancer);

        stats.verified_kudos = stats
            .verified_kudos
            .checked_add(1)
            .ok_or(KudosError::ArithmeticOverflow)?;

        env.storage()
            .persistent()
            .set(&DataKey::FreelancerStats(record.freelancer.clone()), &stats);

        KudosVerified { id, admin }.publish(&env);

        Ok(record)
    }

    pub fn get_kudos(env: Env, id: u64) -> Result<KudosRecord, KudosError> {
        require_initialized(&env)?;
        read_record(&env, id)
    }

    pub fn get_freelancer_kudos(env: Env, freelancer: Address) -> Vec<KudosRecord> {
        let ids: Vec<u64> = env
            .storage()
            .persistent()
            .get(&DataKey::FreelancerIds(freelancer))
            .unwrap_or(Vec::new(&env));

        records_from_ids(&env, ids)
    }

    pub fn get_client_kudos(env: Env, client: Address) -> Vec<KudosRecord> {
        let ids: Vec<u64> = env
            .storage()
            .persistent()
            .get(&DataKey::ClientIds(client))
            .unwrap_or(Vec::new(&env));

        records_from_ids(&env, ids)
    }

    pub fn get_freelancer_stats(env: Env, freelancer: Address) -> FreelancerStats {
        read_freelancer_stats(&env, &freelancer)
    }

    pub fn get_total_kudos(env: Env) -> Result<u64, KudosError> {
        require_initialized(&env)?;

        let next_id: u64 = env
            .storage()
            .instance()
            .get(&DataKey::NextId)
            .ok_or(KudosError::NotInitialized)?;

        Ok(next_id.saturating_sub(1))
    }

    pub fn get_badge_contract(env: Env) -> Result<Address, KudosError> {
        read_badge_contract(&env)
    }

    pub fn get_admin(env: Env) -> Result<Address, KudosError> {
        read_admin(&env)
    }
}

#[cfg(test)]
mod test;
