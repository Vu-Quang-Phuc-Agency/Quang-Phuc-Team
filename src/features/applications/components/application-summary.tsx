import { applicationFieldValue } from "../format";
import { APPLICATION_FIELD_LABEL, APPLICATION_FIELDS, type ApplicationDetails } from "../schemas";

/** Read-only list of the creator fields, used before sending and in the admin view. */
export function ApplicationSummary({ details }: { details: ApplicationDetails }) {
  return (
    <dl className="flex flex-col divide-y divide-line rounded-md border border-line bg-surface/60 px-4 text-sm">
      {APPLICATION_FIELDS.map((field) => (
        <div key={field} className="flex items-baseline justify-between gap-4 py-2.5">
          <dt className="shrink-0 text-muted">{APPLICATION_FIELD_LABEL[field]}</dt>
          <dd className="min-w-0 text-right font-semibold break-words text-ink">
            {applicationFieldValue(field, details)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
