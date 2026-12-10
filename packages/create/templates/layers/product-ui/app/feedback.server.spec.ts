/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { feedbackOf, feedbackWarning, widgetFor } from "./feedback.server";

const SRC = "https://widget.example.com/loader.js";

describe("the feedback widget's configuration", () => {
  test("is off when neither variable is set", () => {
    expect(feedbackOf({})).toBeNull();
  });

  test("is off with only one of the two", () => {
    expect(feedbackOf({ FEEDBACK_WIDGET_SRC: SRC })).toBeNull();
    expect(feedbackOf({ FEEDBACK_WIDGET_KEY: "k" })).toBeNull();
  });

  test("counts an empty or blank value as unset", () => {
    expect(
      feedbackOf({ FEEDBACK_WIDGET_SRC: "", FEEDBACK_WIDGET_KEY: "k" }),
    ).toBeNull();
    expect(
      feedbackOf({ FEEDBACK_WIDGET_SRC: SRC, FEEDBACK_WIDGET_KEY: "  " }),
    ).toBeNull();
  });

  test("is on with both, its origin derived from the URL", () => {
    expect(
      feedbackOf({ FEEDBACK_WIDGET_SRC: SRC, FEEDBACK_WIDGET_KEY: "k" }),
    ).toEqual({ src: SRC, key: "k", origin: "https://widget.example.com" });
  });

  test("keeps a port in the origin", () => {
    const widget = feedbackOf({
      FEEDBACK_WIDGET_SRC: "https://cdn.example.com:8443/w.js",
      FEEDBACK_WIDGET_KEY: "k",
    });
    expect(widget?.origin).toBe("https://cdn.example.com:8443");
  });

  test("refuses a URL that is not absolute, naming the variable and not the value", () => {
    expect(() =>
      feedbackOf({
        FEEDBACK_WIDGET_SRC: "not a url",
        FEEDBACK_WIDGET_KEY: "k",
      }),
    ).toThrow("FEEDBACK_WIDGET_SRC must be an absolute URL.");
  });

  test("refuses http, except on localhost outside production", () => {
    const http = "http://widget.example.com/w.js";
    expect(() =>
      feedbackOf({ FEEDBACK_WIDGET_SRC: http, FEEDBACK_WIDGET_KEY: "k" }),
    ).toThrow("https");
    const local = "http://localhost:4000/w.js";
    expect(
      feedbackOf({ FEEDBACK_WIDGET_SRC: local, FEEDBACK_WIDGET_KEY: "k" })
        ?.origin,
    ).toBe("http://localhost:4000");
    expect(() =>
      feedbackOf({
        FEEDBACK_WIDGET_SRC: local,
        FEEDBACK_WIDGET_KEY: "k",
        NODE_ENV: "production",
      }),
    ).toThrow("https");
  });

  test("warns when only one variable is set, and says nothing otherwise", () => {
    expect(feedbackWarning({ FEEDBACK_WIDGET_SRC: SRC })).toContain(
      "FEEDBACK_WIDGET_KEY",
    );
    expect(feedbackWarning({ FEEDBACK_WIDGET_KEY: "k" })).toContain(
      "FEEDBACK_WIDGET_SRC",
    );
    expect(feedbackWarning({})).toBeNull();
    expect(
      feedbackWarning({ FEEDBACK_WIDGET_SRC: SRC, FEEDBACK_WIDGET_KEY: "k" }),
    ).toBeNull();
  });
});

describe("what the shell's loader gives the page", () => {
  const widget = feedbackOf({
    FEEDBACK_WIDGET_SRC: SRC,
    FEEDBACK_WIDGET_KEY: "k",
  });

  test("widget on, signed in: the configuration, without the origin", () => {
    expect(widgetFor(widget, { id: "ada" })).toEqual({ src: SRC, key: "k" });
  });

  test("widget on, signed out: null", () => {
    expect(widgetFor(widget, null)).toBeNull();
  });

  test("widget off, signed in: null", () => {
    expect(widgetFor(null, { id: "ada" })).toBeNull();
  });

  test("widget off, signed out: null", () => {
    expect(widgetFor(null, null)).toBeNull();
  });
});
