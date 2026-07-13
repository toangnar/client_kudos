#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, Address, Env,
};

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

#[contractevent(topics = ["badge", "init"])]
pub struct BadgeInitialized {
    pub admin: Address,
    pub authorized_caller: Address,
}

#[contractevent(topics = ["badge", "record"])]
pub struct KudosRecorded {
    pub freelancer: Address,
    pub total_kudos: u32,
    pub average_rating_x100: u32,
    pub level: BadgeLevel,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Initialized,
    Admin,
    AuthorizedCaller,
    Profile(Address),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum BadgeError {
    AlreadyInitialized = 1,
    NotInitialized = 2,
    InvalidRating = 3,
    ArithmeticOverflow = 4,
}

#[contract]
pub struct KudosBadge;

fn calculate_level(total_kudos: u32, average_rating_x100: u32) -> BadgeLevel {
    if total_kudos >= 10 && average_rating_x100 >= 450 {
        BadgeLevel::TopRated
    } else if total_kudos >= 5 && average_rating_x100 >= 400 {
        BadgeLevel::Trusted
    } else if total_kudos >= 2 {
        BadgeLevel::Rising
    } else {
        BadgeLevel::New
    }
}

fn require_initialized(env: &Env) -> Result<(), BadgeError> {
    if env.storage().instance().has(&DataKey::Initialized) {
        Ok(())
    } else {
        Err(BadgeError::NotInitialized)
    }
}

#[contractimpl]
impl KudosBadge {
    pub fn initialize(
        env: Env,
        admin: Address,
        authorized_caller: Address,
    ) -> Result<(), BadgeError> {
        if env.storage().instance().has(&DataKey::Initialized) {
            return Err(BadgeError::AlreadyInitialized);
        }

        admin.require_auth();

        env.storage().instance().set(&DataKey::Initialized, &true);

        env.storage().instance().set(&DataKey::Admin, &admin);

        env.storage()
            .instance()
            .set(&DataKey::AuthorizedCaller, &authorized_caller);

        BadgeInitialized {
            admin,
            authorized_caller,
        }
        .publish(&env);

        Ok(())
    }

    pub fn record_kudos(
        env: Env,
        freelancer: Address,
        rating: u32,
    ) -> Result<BadgeProfile, BadgeError> {
        require_initialized(&env)?;

        if !(1..=5).contains(&rating) {
            return Err(BadgeError::InvalidRating);
        }

        let authorized_caller: Address = env
            .storage()
            .instance()
            .get(&DataKey::AuthorizedCaller)
            .ok_or(BadgeError::NotInitialized)?;

        authorized_caller.require_auth();

        let profile_key = DataKey::Profile(freelancer.clone());

        let mut profile: BadgeProfile =
            env.storage()
                .persistent()
                .get(&profile_key)
                .unwrap_or(BadgeProfile {
                    freelancer: freelancer.clone(),
                    total_kudos: 0,
                    rating_sum: 0,
                    average_rating_x100: 0,
                    level: BadgeLevel::New,
                    updated_at: 0,
                });

        profile.total_kudos = profile
            .total_kudos
            .checked_add(1)
            .ok_or(BadgeError::ArithmeticOverflow)?;

        profile.rating_sum = profile
            .rating_sum
            .checked_add(rating)
            .ok_or(BadgeError::ArithmeticOverflow)?;

        let scaled_rating_sum = profile
            .rating_sum
            .checked_mul(100)
            .ok_or(BadgeError::ArithmeticOverflow)?;

        profile.average_rating_x100 = scaled_rating_sum / profile.total_kudos;

        profile.level = calculate_level(profile.total_kudos, profile.average_rating_x100);

        profile.updated_at = env.ledger().timestamp();

        env.storage().persistent().set(&profile_key, &profile);

        KudosRecorded {
            freelancer,
            total_kudos: profile.total_kudos,
            average_rating_x100: profile.average_rating_x100,
            level: profile.level.clone(),
        }
        .publish(&env);

        Ok(profile)
    }

    pub fn get_profile(env: Env, freelancer: Address) -> Option<BadgeProfile> {
        env.storage()
            .persistent()
            .get(&DataKey::Profile(freelancer))
    }

    pub fn get_level(env: Env, freelancer: Address) -> BadgeLevel {
        match Self::get_profile(env, freelancer) {
            Some(profile) => profile.level,
            None => BadgeLevel::New,
        }
    }

    pub fn get_authorized_caller(env: Env) -> Result<Address, BadgeError> {
        require_initialized(&env)?;

        env.storage()
            .instance()
            .get(&DataKey::AuthorizedCaller)
            .ok_or(BadgeError::NotInitialized)
    }

    pub fn get_admin(env: Env) -> Result<Address, BadgeError> {
        require_initialized(&env)?;

        env.storage()
            .instance()
            .get(&DataKey::Admin)
            .ok_or(BadgeError::NotInitialized)
    }
}

#[cfg(test)]
mod test;
