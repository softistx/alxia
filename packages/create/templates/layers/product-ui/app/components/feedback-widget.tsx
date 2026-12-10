import { useNonce } from "@softistx/alxia-react-router/document";
import { useEffect } from "react";

type Props = {
  /** The widget's loader script URL. */
  src: string;
  /** The project key the widget reports to. */
  projectKey: string;
};

/**
 * Loads the feedback widget's script once, with the CSP nonce, from the
 * signed-in shell only. The widget floats over the content: the page reserves
 * no lane for it. Sign-out is a document request, so the next page starts
 * without the script: nothing to tear down.
 */
export function FeedbackWidget({ src, projectKey }: Props) {
  const nonce = useNonce();
  useEffect(() => {
    if (document.querySelector(`script[data-feedback-widget]`)) return;
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    // A script added by script, under 'strict-dynamic', runs when the
    // nonce-carrying page trusts it; the nonce is set for the policies without it.
    if (nonce) script.nonce = nonce;
    script.dataset["projectKey"] = projectKey;
    script.dataset["feedbackWidget"] = "";
    document.head.append(script);
  }, [src, projectKey, nonce]);
  return null;
}
