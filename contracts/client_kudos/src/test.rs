#![cfg(test)]

use super::{ClientKudos, ClientKudosClient};
use kudos_badge::{BadgeLevel, KudosBadge, KudosBadgeClient};
use soroban_sdk::{testutils::Address as _, Address, Env, String};

struct TestContext {
    env: Env,
    main_contract: Address,
    badge_contract: Address,
    admin: Address,
}

fn text(env: &Env, value: &str) -> String {
    String::from_str(env, value)
}

fn setup() -> TestContext {
    let env = Env::default();
    env.mock_all_auths();

    let main_contract = env.register(ClientKudos, ());

    let badge_contract = env.register(KudosBadge, ());

    let admin = Address::generate(&env);

    KudosBadgeClient::new(&env, &badge_contract).initialize(&admin, &main_contract);

    ClientKudosClient::new(&env, &main_contract).initialize(&admin, &badge_contract);

    TestContext {
        env,
        main_contract,
        badge_contract,
        admin,
    }
}

#[test]
fn initializes_with_badge_contract() {
    let context = setup();

    let client = ClientKudosClient::new(&context.env, &context.main_contract);

    assert_eq!(client.get_admin(), context.admin,);

    assert_eq!(client.get_badge_contract(), context.badge_contract,);

    assert_eq!(client.get_total_kudos(), 0,);
}

#[test]
fn publishes_kudos_and_updates_badge_contract() {
    let context = setup();

    let client = ClientKudosClient::new(&context.env, &context.main_contract);

    let badge_client = KudosBadgeClient::new(&context.env, &context.badge_contract);

    let client_address = Address::generate(&context.env);

    let freelancer = Address::generate(&context.env);

    let record = client.publish_kudos(
        &client_address,
        &freelancer,
        &5,
        &text(&context.env, "website-redesign"),
        &text(&context.env, "Excellent delivery and communication."),
    );

    assert_eq!(record.id, 1);
    assert_eq!(record.client, client_address);
    assert_eq!(record.freelancer, freelancer);
    assert_eq!(record.rating, 5);
    assert!(!record.verified);
    assert_eq!(record.badge_total_kudos, 1);
    assert_eq!(record.badge_average_rating_x100, 500,);

    let badge_profile = badge_client
        .get_profile(&freelancer)
        .expect("badge profile should exist");

    assert_eq!(badge_profile.total_kudos, 1);
    assert_eq!(badge_profile.average_rating_x100, 500,);
    assert_eq!(badge_profile.level, BadgeLevel::New,);

    assert_eq!(client.get_kudos(&1), record,);

    assert_eq!(client.get_total_kudos(), 1,);
}

#[test]
fn tracks_freelancer_statistics() {
    let context = setup();

    let client = ClientKudosClient::new(&context.env, &context.main_contract);

    let first_client = Address::generate(&context.env);

    let second_client = Address::generate(&context.env);

    let freelancer = Address::generate(&context.env);

    client.publish_kudos(
        &first_client,
        &freelancer,
        &5,
        &text(&context.env, "stellar-dashboard"),
        &text(&context.env, "Strong technical work."),
    );

    client.publish_kudos(
        &second_client,
        &freelancer,
        &3,
        &text(&context.env, "mobile-interface"),
        &text(&context.env, "Good final delivery."),
    );

    let stats = client.get_freelancer_stats(&freelancer);

    assert_eq!(stats.total_kudos, 2);
    assert_eq!(stats.rating_sum, 8);
    assert_eq!(stats.average_rating_x100, 400,);
    assert_eq!(stats.verified_kudos, 0);
}

#[test]
fn indexes_kudos_by_client_and_freelancer() {
    let context = setup();

    let contract_client = ClientKudosClient::new(&context.env, &context.main_contract);

    let client_address = Address::generate(&context.env);

    let freelancer = Address::generate(&context.env);

    contract_client.publish_kudos(
        &client_address,
        &freelancer,
        &4,
        &text(&context.env, "payment-integration"),
        &text(&context.env, "Reliable project delivery."),
    );

    let client_records = contract_client.get_client_kudos(&client_address);

    let freelancer_records = contract_client.get_freelancer_kudos(&freelancer);

    assert_eq!(client_records.len(), 1);
    assert_eq!(freelancer_records.len(), 1);

    assert_eq!(client_records.get(0).unwrap().id, 1,);

    assert_eq!(freelancer_records.get(0).unwrap().id, 1,);
}

#[test]
fn admin_can_verify_kudos() {
    let context = setup();

    let client = ClientKudosClient::new(&context.env, &context.main_contract);

    let client_address = Address::generate(&context.env);

    let freelancer = Address::generate(&context.env);

    let record = client.publish_kudos(
        &client_address,
        &freelancer,
        &5,
        &text(&context.env, "soroban-contract"),
        &text(&context.env, "Completed all milestones."),
    );

    let verified = client.verify_kudos(&record.id);

    assert!(verified.verified);

    let stats = client.get_freelancer_stats(&freelancer);

    assert_eq!(stats.verified_kudos, 1);
}

#[test]
#[should_panic]
fn rejects_invalid_rating() {
    let context = setup();

    let client = ClientKudosClient::new(&context.env, &context.main_contract);

    let client_address = Address::generate(&context.env);

    let freelancer = Address::generate(&context.env);

    client.publish_kudos(
        &client_address,
        &freelancer,
        &6,
        &text(&context.env, "invalid-rating"),
        &text(&context.env, "This should fail."),
    );
}

#[test]
#[should_panic]
fn rejects_same_client_and_freelancer() {
    let context = setup();

    let client = ClientKudosClient::new(&context.env, &context.main_contract);

    let participant = Address::generate(&context.env);

    client.publish_kudos(
        &participant,
        &participant,
        &5,
        &text(&context.env, "self-review"),
        &text(&context.env, "This should fail."),
    );
}

#[test]
#[should_panic]
fn prevents_duplicate_verification() {
    let context = setup();

    let client = ClientKudosClient::new(&context.env, &context.main_contract);

    let client_address = Address::generate(&context.env);

    let freelancer = Address::generate(&context.env);

    let record = client.publish_kudos(
        &client_address,
        &freelancer,
        &5,
        &text(&context.env, "verified-project"),
        &text(&context.env, "Ready for verification."),
    );

    client.verify_kudos(&record.id);
    client.verify_kudos(&record.id);
}
