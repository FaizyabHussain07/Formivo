import { Button } from "@/components/ui/button";
import type { FormNotificationSetting, NotificationPreferences } from "@/lib/notifications/queries";

type PreferencesFormProps = {
  action: (formData: FormData) => Promise<void>;
  preferences: NotificationPreferences;
  /** Marketing consent is separate from product notifications and can be hidden. */
  showMarketing: boolean;
  forms?: FormNotificationSetting[];
};

function Toggle({
  name,
  label,
  description,
  defaultChecked,
}: {
  name: string;
  label: string;
  description: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex items-start gap-3 rounded-lg border border-border bg-surface p-4">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="accent-brand mt-0.5 size-4 shrink-0 rounded border-border-strong"
      />
      <span className="flex flex-col gap-1">
        <span className="text-sm font-medium text-foreground">{label}</span>
        <span className="text-xs leading-5 text-foreground-secondary">{description}</span>
      </span>
    </label>
  );
}

/**
 * Notification preferences. Marketing consent is a separate control from product
 * email, because the two have different legal bases and different senders.
 */
export function NotificationPreferencesForm({
  action,
  preferences,
  showMarketing,
  forms = [],
}: PreferencesFormProps) {
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <Toggle
          name="emailNewSubmission"
          label="Email me about new submissions"
          description="One email per submission, sent to your account address. Turn this off and in-app notifications still work."
          defaultChecked={preferences.emailNewSubmission}
        />
        <Toggle
          name="emailInvitation"
          label="Email me about client invitations"
          description="Invitation accepted, access revoked and similar account notices."
          defaultChecked={preferences.emailInvitation}
        />
      </div>

      {forms.length > 0 ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-medium text-foreground">Per form</legend>
          <p className="text-xs text-foreground-secondary">
            Turn off emails for one form and keep them for the rest.
          </p>
          {forms.map((form) => (
            <label
              key={form.formId}
              className="flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-sm"
            >
              <input
                type="checkbox"
                name={`form:${form.formId}`}
                defaultChecked={form.emailEnabled}
                className="accent-brand size-4 shrink-0 rounded border-border-strong"
              />
              <span className="text-foreground">{form.formName}</span>
            </label>
          ))}
        </fieldset>
      ) : null}

      {showMarketing ? (
        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-medium text-foreground">Product emails</h3>
          <Toggle
            name="marketingOptIn"
            label="Send me occasional product emails"
            description="Tips, examples and updates. Separate from submission alerts. You can turn this off at any time, and security email is never affected."
            defaultChecked={preferences.marketingOptIn}
          />
        </div>
      ) : null}

      <div>
        <Button type="submit">Save notification settings</Button>
      </div>
    </form>
  );
}
