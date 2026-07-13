#![cfg(test)]

use super::{BadgeLevel, KudosBadge, KudosBadgeClient};
use soroban_sdk::{testutils::Address as _, Address, Env};

fn setup() -> (Env, Address, Address, Address) {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(KudosBadge, ());
    let admin = Address::generate(&env);
    let authorized_caller = Address::generate(&env);

    let client = KudosBadgeClient::new(&env, &contract_id);

    client.initialize(&admin, &authorized_caller);

    (env, contract_id, admin, authorized_caller)
}

#[test]
fn records_and_reads_profile() {
    let (env, contract_id, _admin, _authorized_caller) = setup();

    let client = KudosBadgeClient::new(&env, &contract_id);

    let freelancer = Address::generate(&env);

    let profile = client.record_kudos(&freelancer, &5);

    assert_eq!(profile.freelancer, freelancer);
    assert_eq!(profile.total_kudos, 1);
    assert_eq!(profile.rating_sum, 5);
    assert_eq!(profile.average_rating_x100, 500);
    assert_eq!(profile.level, BadgeLevel::New);

    let stored_profile = client
        .get_profile(&freelancer)
        .expect("profile should exist");

    assert_eq!(stored_profile, profile);
}

#[test]
fn promotes_freelancer_through_badge_levels() {
    let (env, contract_id, _admin, _authorized_caller) = setup();

    let client = KudosBadgeClient::new(&env, &contract_id);

    let freelancer = Address::generate(&env);

    let first = client.record_kudos(&freelancer, &5);

    assert_eq!(first.level, BadgeLevel::New);

    let second = client.record_kudos(&freelancer, &5);

    assert_eq!(second.level, BadgeLevel::Rising);

    for _ in 0..3 {
        client.record_kudos(&freelancer, &5);
    }

    assert_eq!(client.get_level(&freelancer), BadgeLevel::Trusted,);

    for _ in 0..5 {
        client.record_kudos(&freelancer, &5);
    }

    assert_eq!(client.get_level(&freelancer), BadgeLevel::TopRated,);
}

#[test]
fn returns_authorized_caller_and_admin() {
    let (env, contract_id, admin, authorized_caller) = setup();

    let client = KudosBadgeClient::new(&env, &contract_id);

    assert_eq!(client.get_admin(), admin,);

    assert_eq!(client.get_authorized_caller(), authorized_caller,);
}

#[test]
#[should_panic]
fn rejects_rating_below_one() {
    let (env, contract_id, _admin, _authorized_caller) = setup();

    let client = KudosBadgeClient::new(&env, &contract_id);

    let freelancer = Address::generate(&env);

    client.record_kudos(&freelancer, &0);
}

#[test]
#[should_panic]
fn prevents_second_initialization() {
    let (env, contract_id, admin, authorized_caller) = setup();

    let client = KudosBadgeClient::new(&env, &contract_id);

    client.initialize(&admin, &authorized_caller);
}
