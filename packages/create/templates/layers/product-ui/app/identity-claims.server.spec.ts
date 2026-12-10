/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { identityOfClaims } from "./identity-claims.server";

describe("identityOfClaims", () => {
  test("names the account, its e-mail and its relayed picture", () => {
    expect(
      identityOfClaims({
        sub: "acc_1",
        name: "Ada Lovelace",
        email: "ada@example.test",
        updated_at: 1700000000,
      }),
    ).toEqual({
      id: "acc_1",
      name: "Ada Lovelace",
      email: "ada@example.test",
      picture: "/media/accounts/acc_1/picture?v=1700000000",
    });
  });

  test("falls back to the id for a name, and to version 0", () => {
    expect(identityOfClaims({ sub: "acc_1" })).toEqual({
      id: "acc_1",
      name: "acc_1",
      email: null,
      picture: "/media/accounts/acc_1/picture?v=0",
    });
  });

  test("has no picture for an id the relay would refuse", () => {
    expect(identityOfClaims({ sub: "a/b?c" }).picture).toBeNull();
  });
});
