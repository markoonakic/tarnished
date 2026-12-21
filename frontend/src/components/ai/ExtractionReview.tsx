import { randomId } from '@/lib/randomId';
import Button from '@/components/ui/Button';
import { formatDate } from '@/lib/displayDate';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import { useTranslation } from 'react-i18next';
import Card from '@/components/Card';
import HelpTip from '../HelpTip';
import SearchableCombobox from '@/components/SearchableCombobox';
import { useJobAnalysis } from '@/hooks/useJobAnalysis';
import {
  analysesApi,
  type AnalysisTarget,
  type Proposal,
  type ReviewChoice,
} from '@/lib/apiAnalyses';
import { apiV030, type Company } from '@/lib/apiV030';
import AnalysisStatus from './AnalysisStatus';
import ConfirmExtraction from './ConfirmExtraction';

const ghost =
  'text-fg1 hover:bg-bg2 hover:text-fg0 flex cursor-pointer items-center gap-1.5 rounded bg-transparent px-3 py-1.5 text-sm transition-all duration-200 ease-in-out disabled:opacity-50 focus:ring-2 focus:ring-accent';
const basics = [
  'title',
  'company',
  'location',
  'work_mode',
  'employment_type',
  'seniority',
];
const pay = ['salary_min', 'salary_max', 'salary_currency', 'pay_period'];
const group = (item: Proposal) =>
  basics.includes(item.field)
    ? 'basics'
    : pay.includes(item.field)
      ? 'pay'
      : item.field;

export default function ExtractionReview({
  target,
  refreshKey,
  source,
  current = {},
  legacy = [],
  onUpdated,
  hideEmpty = false,
}: {
  target: AnalysisTarget;
  refreshKey?: string | number;
  source?: string | null;
  current?: Record<string, unknown>;
  legacy?: string[];
  onUpdated?: () => void;
  hideEmpty?: boolean;
}) {
  const { t } = useTranslation();
  const controller = useJobAnalysis('EXTRACTION', target, refreshKey);
  const { analysis, busy, loading, running } = controller;
  const [choices, setChoices] = useState<Record<string, ReviewChoice>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmRun, setConfirmRun] = useState(false);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companiesLoading, setCompaniesLoading] = useState(false);
  const [companiesFailed, setCompaniesFailed] = useState(false);
  const [companiesRetry, setCompaniesRetry] = useState(0);
  const updated = useRef(onUpdated);
  useEffect(() => {
    updated.current = onUpdated;
  }, [onUpdated]);
  const previousReviewState = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (
      analysis?.review_state === 'saved' &&
      previousReviewState.current &&
      previousReviewState.current !== 'saved'
    )
      updated.current?.();
    previousReviewState.current = analysis?.review_state;
  }, [analysis?.id, analysis?.review_state]);
  const [companyId, setCompanyId] = useState('');
  const [companyRequestKey, setCompanyRequestKey] = useState(() => randomId());
  const items = analysis?.draft.items ?? [];
  const unverifiedCount = analysis?.draft.unverified_count ?? 0;
  const omittedHelp = unverifiedCount > 0 && (
    <HelpTip label={t('ai.unverifiedHelp')}>
      {t('ai.unverifiedItems', { count: unverifiedCount })}
    </HelpTip>
  );
  const hasCompany = items.some((item) => item.field === 'company');
  useEffect(() => {
    setCompaniesFailed(false);
    if (!hasCompany) {
      setCompaniesLoading(false);
      return;
    }
    let active = true;
    setCompaniesLoading(true);
    async function loadCompanies() {
      const first = await apiV030.companies({ page: 1, per_page: 100 });
      const items = [...first.items];
      for (
        let page = 2;
        active && page <= Math.ceil(first.total / 100);
        page++
      ) {
        items.push(...(await apiV030.companies({ page, per_page: 100 })).items);
      }
      if (active) setCompanies(items);
    }
    void loadCompanies()
      .catch(() => {
        if (active) setCompaniesFailed(true);
      })
      .finally(() => {
        if (active) setCompaniesLoading(false);
      });
    return () => {
      active = false;
      setCompaniesLoading(false);
    };
    // Company options do not change on every polling read.
  }, [hasCompany, companiesRetry]);
  useLayoutEffect(() => {
    setChoices({});
    setEditing(null);
    setCompanyId('');
  }, [analysis?.id, analysis?.revision]);
  const disabled = busy || running || saving || loading;
  const reviewed = Object.values(choices);
  useUnsavedChanges(saving || reviewed.length > 0 || editing !== null);
  const companyProposal = items.find((item) => item.field === 'company');
  const companyChoice = companyProposal && choices[companyProposal.id];
  const companyNeeded = companyChoice && companyChoice.decision !== 'rejected';
  const companyValue = String(
    (companyProposal && choices[companyProposal.id]?.value) ??
      companyProposal?.value ??
      ''
  ).trim();
  const selectedCompany =
    companies.find((company) => company.id === companyId) ??
    companies.find(
      (company) =>
        company.name.trim().toLowerCase() === companyValue.toLowerCase()
    );
  const saveBlocked = saving
    ? t('ai.saving')
    : busy || running
      ? t('ai.analyzing')
      : loading || companiesLoading
        ? t('ai.loading')
        : companiesFailed && companyNeeded
          ? t('ai.companyLookupFailed')
          : analysis?.stale
            ? t('ai.sourceChanged')
            : !reviewed.length
              ? t('ai.reviewSelection')
              : '';
  const groups = [...new Set(items.map(group))];
  const displayValue = (field: string, value: string | number) =>
    ['work_mode', 'employment_type', 'pay_period'].includes(field)
      ? t(`ai.value.${value}`, { defaultValue: String(value) })
      : value;
  function decide(item: Proposal, decision: ReviewChoice['decision']) {
    setChoices((value) => ({
      ...value,
      [item.id]: { id: item.id, decision, value: item.value },
    }));
    setEditing(null);
  }
  async function save() {
    if (!analysis || saveBlocked) return;
    setSaving(true);
    controller.setError(false);
    try {
      let savedCompanyId = selectedCompany?.id;
      if (
        companyProposal &&
        choices[companyProposal.id] &&
        choices[companyProposal.id].decision !== 'rejected' &&
        !savedCompanyId
      ) {
        const company = await apiV030.createCompany(
          { name: companyValue },
          companyRequestKey
        );
        setCompanies((value) => [...value, company]);
        setCompanyId(company.id);
        setCompanyRequestKey(randomId());
        savedCompanyId = company.id;
      }
      const payload = reviewed.map((choice) =>
        items.find((item) => item.id === choice.id)?.field === 'company'
          ? { ...choice, company_id: savedCompanyId }
          : choice
      );
      const revision = current.evidence_revision ?? current.revision;
      controller.setAnalysis(
        await analysesApi.review(
          typeof revision === 'number'
            ? { ...analysis, target_revision: revision }
            : analysis,
          payload
        )
      );
      setChoices({});
    } catch {
      controller.setError(true);
    } finally {
      setSaving(false);
    }
  }
  const run = (
    <>
      <Button
        type="button"
        disabled={disabled || !source}
        onClick={() => setConfirmRun(true)}
      >
        <i className="bi-stars mr-1" aria-hidden="true" />
        {t(analysis ? 'ai.runAgain' : 'ai.extract')}
      </Button>
      {confirmRun && (
        <ConfirmExtraction
          onClose={() => setConfirmRun(false)}
          onConfirm={() => void controller.run()}
        />
      )}
    </>
  );
  if (hideEmpty && !analysis && !controller.error) return null;
  if (analysis?.review_state === 'saved')
    return (
      <Card
        title={
          <>
            {t('ai.savedSummary', {
              date: formatDate(analysis.updated_at),
              count: analysis.reviewed.filter(
                (row) => row.decision !== 'rejected'
              ).length,
            })}{' '}
            {omittedHelp}
          </>
        }
        icon="bi-check2-all"
        actions={run}
        className="border-accent border-l-2"
      >
        <AnalysisStatus controller={controller} />
      </Card>
    );
  return (
    <Card
      title={
        <>
          {t('ai.reviewTitle')} {omittedHelp}
          <HelpTip label={t('ai.reviewTitle')}>
            {t('ai.reviewHint')}
            {legacy.length > 0 && !analysis?.reviewed.length && (
              <span>
                {t('ai.notReviewed')}: {legacy.join(' · ')}
              </span>
            )}
          </HelpTip>
          {items.length > 0 && (
            <span className="text-muted ml-2 text-xs font-normal">
              {t('ai.proposalCount', {
                count: items.length,
                reviewed: reviewed.length,
              })}
            </span>
          )}
        </>
      }
      icon="bi-stars"
      className={items.length ? 'border-accent border-l-2' : ''}
      actions={
        items.length ? (
          <>
            <Button
              type="button"

              disabled={disabled || analysis?.stale}
              onClick={() => {
                setChoices((current) => ({
                  ...Object.fromEntries(
                    items.map((item) => [
                      item.id,
                      {
                        id: item.id,
                        decision: 'accepted' as const,
                        value: item.value,
                      },
                    ])
                  ),
                  ...current,
                }));
              }}
            >
              <i className="bi-check2 icon-sm" aria-hidden="true" />
              {t('ai.acceptAll')}
            </Button>
            <Button
              variant="primary"
              type="button"

              disabled={!!saveBlocked}
              title={saveBlocked || undefined}
              onClick={() => void save()}
            >
              <i className="bi-check2 icon-sm" aria-hidden="true" />
              {t('ai.saveReviewed')}
            </Button>
            {saveBlocked && (
              <HelpTip label={t('ai.saveBlocked')}>{saveBlocked}</HelpTip>
            )}
            {companiesFailed && (
              <Button
                type="button"
                disabled={disabled}
                onClick={() => setCompaniesRetry((value) => value + 1)}
              >
                <i className="bi-arrow-clockwise icon-sm" aria-hidden="true" />
                {t('ai.retryCompanies')}
              </Button>
            )}
          </>
        ) : (
          run
        )
      }
    >
      <AnalysisStatus controller={controller} />
      {analysis?.stale && items.length > 0 && (
        <div className="text-yellow-bright mb-4 text-sm">
          {t('ai.sourceChanged')} {run}
        </div>
      )}

      {groups.map((name) => (
        <div key={name} className="mb-4 last:mb-0">
          <h4 className="text-muted mb-1 text-xs font-semibold uppercase">
            {t(`ai.field.${name}`)}
          </h4>
          {items
            .filter((item) => group(item) === name)
            .map((item) => {
              const choice = choices[item.id];
              const currentValue =
                current[item.field === 'title' ? 'job_title' : item.field] ??
                current[item.field];
              return (
                <div
                  key={item.id}
                  className="border-bg3 grid grid-cols-1 gap-2 border-b py-3 last:border-0 sm:grid-cols-[8rem_1fr_auto]"
                >
                  <span className="text-muted text-xs">
                    {t(`ai.field.${item.field}`)}
                  </span>
                  <div className="min-w-0 text-sm break-words">
                    {editing === item.id && item.field === 'company' ? (
                      <div>
                        <label
                          htmlFor={`company-${item.id}`}
                          className="sr-only"
                        >
                          {t('ai.chooseCompany')}
                        </label>
                        <SearchableCombobox
                          id={`company-${item.id}`}
                          options={companies.map((company) => ({
                            value: company.id,
                            label: company.name,
                          }))}
                          value={selectedCompany?.id ?? ''}
                          placeholder={companyValue}
                          disabled={disabled || companiesLoading}
                          onChange={(id) => {
                            const company = companies.find(
                              (value) => value.id === id
                            );
                            if (!company) return;
                            setCompanyId(id);
                            setChoices((value) => ({
                              ...value,
                              [item.id]: {
                                id: item.id,
                                decision: 'edited',
                                value: company.name,
                              },
                            }));
                          }}
                          onCreate={(name) => {
                            setCompanyId('');
                            setChoices((value) => ({
                              ...value,
                              [item.id]: {
                                id: item.id,
                                decision: 'edited',
                                value: name,
                              },
                            }));
                          }}
                        />
                      </div>
                    ) : editing === item.id ? (
                      <label className="block">
                        <span className="sr-only">{t('ai.editValue')}</span>
                        <input
                          className="bg-bg2 border-bg3 w-full rounded border p-2"
                          type={
                            typeof item.value === 'number' ? 'number' : 'text'
                          }
                          disabled={disabled}
                          value={choice?.value ?? item.value}
                          onChange={(event) =>
                            setChoices((value) => ({
                              ...value,
                              [item.id]: {
                                id: item.id,
                                decision: 'edited',
                                value: event.target.value,
                              },
                            }))
                          }
                        />
                      </label>
                    ) : (
                      <span>
                        {displayValue(item.field, choice?.value ?? item.value)}
                      </span>
                    )}
                    {item.field === 'company' &&
                      !companiesLoading &&
                      !companiesFailed && (
                        <span className="bg-bg2 text-muted ml-2 inline-flex rounded px-2 py-1 text-xs">
                          {t(
                            selectedCompany
                              ? 'ai.existingCompany'
                              : 'ai.newCompany'
                          )}
                          {selectedCompany && ` · ${selectedCompany.name}`}
                        </span>
                      )}
                    {currentValue != null && currentValue !== '' && (
                      <p className="text-muted mt-1 text-xs">
                        {t('ai.current', {
                          value: String(
                            displayValue(item.field, String(currentValue))
                          ),
                        })}
                      </p>
                    )}
                    <blockquote className="border-accent text-muted mt-1 border-l pl-3 text-xs italic">
                      “{item.quote}”{' '}
                      <span className="not-italic">
                        · {t('ai.fromPosting')}
                      </span>
                    </blockquote>
                    {choice?.decision === 'edited' && (
                      <HelpTip label={t('ai.editedValueHelp')}>
                        {t('ai.userEdited')}
                      </HelpTip>
                    )}
                  </div>
                  <div className="flex items-start gap-1 sm:justify-end">
                    {choice && editing !== item.id ? (
                      <>
                        <span
                          className={`rounded px-2 py-1 text-xs ${choice.decision === 'accepted' ? 'bg-green-bright/10 text-green-bright' : choice.decision === 'edited' ? 'bg-blue-bright/10 text-blue-bright' : 'bg-red-bright/10 text-red-bright'}`}
                        >
                          {t(`ai.${choice.decision}`)}
                        </span>
                        <Button
                          type="button"
                          className={` ${ghost} `}
                          disabled={disabled}
                          onClick={() =>
                            setChoices((value) => {
                              const copy = { ...value };
                              delete copy[item.id];
                              if (item.field === 'company') setCompanyId('');
                              return copy;
                            })
                          }
                        >
                          <i
                            className="bi-arrow-right icon-sm"
                            aria-hidden="true"
                          />
                          {t('ai.undo')}
                        </Button>
                      </>
                    ) : editing === item.id ? (
                      <Button
                        type="button"

                        disabled={disabled}
                        onClick={() => setEditing(null)}
                      >
                        <i
                          className="bi-arrow-right icon-sm"
                          aria-hidden="true"
                        />
                        {t('ai.done')}
                      </Button>
                    ) : (
                      <>
                        <Button
                          variant="icon"
                          type="button"
                          className={` ${ghost} `}
                          disabled={disabled || analysis?.stale}
                          aria-label={t('ai.acceptRow', {
                            value: displayValue(item.field, item.value),
                          })}
                          title={t('ai.accept')}
                          onClick={() => decide(item, 'accepted')}
                        >
                          ✓
                        </Button>
                        <Button
                          variant="icon"
                          type="button"

                          disabled={disabled || analysis?.stale}
                          aria-label={t('ai.editRow', {
                            value: displayValue(item.field, item.value),
                          })}
                          title={t('ai.edit')}
                          onClick={() => {
                            decide(item, 'edited');
                            setEditing(item.id);
                          }}
                        >
                          ✎
                        </Button>
                        <Button
                          variant="danger"
                          type="button"
                          className={` ${ghost} `}
                          disabled={disabled || analysis?.stale}
                          aria-label={t('ai.rejectRow', {
                            value: displayValue(item.field, item.value),
                          })}
                          title={t('ai.reject')}
                          onClick={() => decide(item, 'rejected')}
                        >
                          ×
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      ))}
    </Card>
  );
}
