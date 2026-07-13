import {
  describe,
  expect,
  it,
} from "vitest";
import {
  isValidContractId,
} from "../contractConfig";
import {
  describeContractError,
} from "./contract";

describe("contract ID validation", () => {
  it("accepts a correctly formatted contract ID", () => {
    const contractId = `C${"A".repeat(55)}`;

    expect(
      isValidContractId(contractId),
    ).toBe(true);
  });

  it("rejects a Stellar account address", () => {
    const accountAddress = `G${"A".repeat(55)}`;

    expect(
      isValidContractId(accountAddress),
    ).toBe(false);
  });

  it("rejects a contract ID with an invalid length", () => {
    const shortContractId = `C${"A".repeat(20)}`;

    expect(
      isValidContractId(shortContractId),
    ).toBe(false);
  });

  it("rejects lowercase characters", () => {
    const lowercaseContractId =
      `C${"a".repeat(55)}`;

    expect(
      isValidContractId(lowercaseContractId),
    ).toBe(false);
  });
});

describe("contract error descriptions", () => {
  it("maps an invalid rating error", () => {
    const result = describeContractError(
      new Error("Error(Contract, #4)"),
    );

    expect(result).toBe(
      "Rating must be between 1 and 5.",
    );
  });

  it("maps a same-participant error", () => {
    const result = describeContractError(
      new Error("Error(Contract, #5)"),
    );

    expect(result).toBe(
      "The client and freelancer must be different accounts.",
    );
  });

  it("maps a missing project reference error", () => {
    const result = describeContractError(
      new Error("Error(Contract, #6)"),
    );

    expect(result).toBe(
      "Project reference is required.",
    );
  });

  it("maps an empty feedback error", () => {
    const result = describeContractError(
      new Error("Error(Contract, #8)"),
    );

    expect(result).toBe(
      "Feedback is required.",
    );
  });

  it("maps a missing kudos record error", () => {
    const result = describeContractError(
      new Error("Error(Contract, #11)"),
    );

    expect(result).toBe(
      "The requested kudos record was not found.",
    );
  });

  it("maps a duplicate verification error", () => {
    const result = describeContractError(
      new Error("Error(Contract, #12)"),
    );

    expect(result).toBe(
      "This kudos record has already been verified.",
    );
  });

  it("preserves an unknown error message", () => {
    const result = describeContractError(
      new Error("Freighter request rejected."),
    );

    expect(result).toBe(
      "Freighter request rejected.",
    );
  });

  it("supports non-Error values", () => {
    const result = describeContractError(
      "RPC unavailable",
    );

    expect(result).toBe(
      "RPC unavailable",
    );
  });
});