import { randomUUID } from 'node:crypto';

import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  CreateResumeVersionRevisionInput,
  ResumeSelectionReview,
} from '@repo/types';
import {
  CANONICAL_CAREEROS_LATEX_TEMPLATE,
  generateLatexFromProfile,
} from '@repo/types';

import { CareerProfileService } from '../career-profile/career-profile.service';
import type { MasterCareerProfile } from '../career-profile/career-profile.types';
import {
  RESUME_PROFILE_REPOSITORY,
  type ResumeProfileRepository,
} from './resume-profile.repository';
import {
  type CreateResumeVersionInput,
  type HighlightRule,
  RESUME_SECTIONS,
  type ResumeOutputFormat,
  type ResumeProfile,
  type ResumeProfileInput,
  type ResumeSection,
  type ResumeVersion,
  type SelectedRecordIds,
} from './resume-profile.types';
import {
  buildCreationDocument,
  buildRevisionDocument,
  DOCUMENT_KEY,
  emptySelection,
  readVersionDocument,
  withoutDocument,
} from './resume-version-document';
import { buildSelectionReview, selectableIds } from './selection-review';

export class ResumeProfileValidationError extends Error {}

/**
 * Resume Profiles reference Master Career Profile records by id (live
 * references). Editing the Master Profile can remove a referenced record; such
 * references are treated as gone rather than making the Resume Profile
 * unusable. Historical ResumeVersions are unaffected: they carry their own
 * masterProfileSnapshot.
 */
const PRIORITY_FIELDS = [
  'priorityProjectIds',
  'prioritySkillIds',
  'priorityExperienceIds',
  'priorityAchievementIds',
  'priorityCertificationIds',
] as const;

type PriorityField = (typeof PRIORITY_FIELDS)[number];
type ReferenceFields = Pick<ResumeProfile, PriorityField | 'highlightRules'>;

function masterIdsByField(
  master: MasterCareerProfile,
): Record<PriorityField, Set<string>> {
  const ids = (records: { id: string }[]) => new Set(records.map((r) => r.id));
  return {
    priorityProjectIds: ids(master.projects),
    prioritySkillIds: ids(master.skills),
    priorityExperienceIds: ids(master.experiences),
    priorityAchievementIds: ids(master.achievements),
    priorityCertificationIds: ids(master.certifications),
  };
}

function allMasterRecordIds(master: MasterCareerProfile): Set<string> {
  return new Set(
    Object.values(masterIdsByField(master)).flatMap((set) => [...set]),
  );
}

/** Ids a stored profile references that no longer resolve in the master. */
function staleReferenceIds(
  profile: ReferenceFields,
  master: MasterCareerProfile,
): Set<string> {
  const idsByField = masterIdsByField(master);
  const all = allMasterRecordIds(master);
  const stale = new Set<string>();
  for (const field of PRIORITY_FIELDS) {
    for (const id of profile[field]) {
      if (!idsByField[field].has(id)) stale.add(id);
    }
  }
  for (const rule of profile.highlightRules) {
    if (!all.has(rule.recordId)) stale.add(rule.recordId);
  }
  return stale;
}

function withoutIds<T extends ReferenceFields>(
  profile: T,
  ids: Set<string>,
): T {
  if (ids.size === 0) return profile;
  const next = { ...profile };
  for (const field of PRIORITY_FIELDS) {
    next[field] = profile[field].filter((id) => !ids.has(id));
  }
  next.highlightRules = profile.highlightRules.filter(
    (rule) => !ids.has(rule.recordId),
  );
  return next;
}

/** A stored profile as seen against the current master: stale references removed. */
export function pruneStaleReferences(
  profile: ResumeProfile,
  master: MasterCareerProfile | undefined,
): ResumeProfile {
  return master
    ? withoutIds(profile, staleReferenceIds(profile, master))
    : profile;
}

/**
 * The LaTeX someone wrote or changed themselves, if any. The standard document
 * is never kept: it is made from the career profile whenever it is needed, so
 * a resume always shows the profile as it is now.
 */
function ownLatex(
  profile: ResumeProfile,
  master: MasterCareerProfile | undefined,
): string | undefined {
  const source = profile.latexSource?.trim();
  if (!source || !master) return source ? profile.latexSource : undefined;
  if (source === generateLatexFromProfile(master, profile).trim()) {
    return undefined;
  }
  // Resumes made at sign-up used to be stored before the profile had anything
  // in it, and stayed empty for good.
  const [standardTop] =
    CANONICAL_CAREEROS_LATEX_TEMPLATE.split('{{FULL_NAME}}');
  const isSignUpCopy =
    source.startsWith(standardTop.trim()) &&
    !/\\header\{(?:Education|Experience|Projects|Certifications)\}/.test(
      source,
    ) &&
    master.experiences.length + master.education.length > 0;
  return isSignUpCopy ? undefined : profile.latexSource;
}

function withOwnLatex(
  profile: ResumeProfile,
  master: MasterCareerProfile | undefined,
): ResumeProfile {
  const styleSettings = Object.fromEntries(
    Object.entries(profile.styleSettings).filter(
      ([key]) => key !== 'latexSource',
    ),
  );
  return { ...profile, styleSettings, latexSource: ownLatex(profile, master) };
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const resumeSectionSet = new Set<string>(RESUME_SECTIONS);

@Injectable()
export class ResumeProfileService {
  constructor(
    @Inject(RESUME_PROFILE_REPOSITORY)
    private readonly resumeProfileRepository: ResumeProfileRepository,
    private readonly careerProfileService: CareerProfileService,
  ) {}

  async listByWorkspace(workspaceId: string): Promise<ResumeProfile[]> {
    const normalizedWorkspaceId = this.normalizeWorkspaceId(workspaceId);
    const [profiles, masterProfile] = await Promise.all([
      this.resumeProfileRepository.listByWorkspace(normalizedWorkspaceId),
      this.careerProfileService.findByWorkspace(normalizedWorkspaceId),
    ]);

    return profiles.map((profile) =>
      structuredClone(
        withOwnLatex(
          pruneStaleReferences(profile, masterProfile),
          masterProfile,
        ),
      ),
    );
  }

  async findById(
    workspaceId: string,
    profileId: string,
  ): Promise<ResumeProfile | undefined> {
    const normalizedWorkspaceId = this.normalizeWorkspaceId(workspaceId);
    const [profile, masterProfile] = await Promise.all([
      this.resumeProfileRepository.findById(
        normalizedWorkspaceId,
        this.normalizeProfileId(profileId),
      ),
      this.careerProfileService.findByWorkspace(normalizedWorkspaceId),
    ]);

    return profile
      ? structuredClone(
          withOwnLatex(
            pruneStaleReferences(profile, masterProfile),
            masterProfile,
          ),
        )
      : undefined;
  }

  async create(
    workspaceId: string,
    input: ResumeProfileInput,
  ): Promise<ResumeProfile> {
    const normalizedWorkspaceId = this.normalizeWorkspaceId(workspaceId);
    const normalizedInput = this.normalizeInput(input);
    const masterProfile = await this.careerProfileService.findByWorkspace(
      normalizedWorkspaceId,
    );

    if (masterProfile) {
      this.validatePriorityIdsAgainstMaster(
        {
          ...normalizedInput,
          id: '',
          workspaceId: normalizedWorkspaceId,
          createdAt: '',
          updatedAt: '',
        },
        masterProfile,
      );
    }

    const timestamp = new Date().toISOString();
    const profile: ResumeProfile = {
      id: randomUUID(),
      workspaceId: normalizedWorkspaceId,
      createdAt: timestamp,
      updatedAt: timestamp,
      ...normalizedInput,
    };

    return structuredClone(
      await this.resumeProfileRepository.create(
        withOwnLatex(profile, masterProfile),
      ),
    );
  }

  async update(
    workspaceId: string,
    profileId: string,
    input: ResumeProfileInput,
  ): Promise<ResumeProfile> {
    const normalizedWorkspaceId = this.normalizeWorkspaceId(workspaceId);
    const normalizedProfileId = this.normalizeProfileId(profileId);
    const existingProfile = await this.resumeProfileRepository.findById(
      normalizedWorkspaceId,
      normalizedProfileId,
    );

    if (!existingProfile) {
      throw new NotFoundException('Resume profile not found.');
    }

    const masterProfile = await this.careerProfileService.findByWorkspace(
      normalizedWorkspaceId,
    );
    // References that were already stored but whose Master Profile records
    // have since been removed are dropped (clients may echo them back);
    // anything else that does not resolve is still rejected below.
    const staleIds = masterProfile
      ? staleReferenceIds(existingProfile, masterProfile)
      : new Set<string>();
    const normalizedInput = withoutIds(this.normalizeInput(input), staleIds);

    if (masterProfile) {
      this.validatePriorityIdsAgainstMaster(
        {
          ...normalizedInput,
          id: existingProfile.id,
          workspaceId: existingProfile.workspaceId,
          createdAt: existingProfile.createdAt,
          updatedAt: existingProfile.updatedAt,
        },
        masterProfile,
      );
    }

    const timestamp = new Date().toISOString();

    const profile: ResumeProfile = {
      ...withoutIds(existingProfile, staleIds),
      ...normalizedInput,
      id: existingProfile.id,
      workspaceId: existingProfile.workspaceId,
      createdAt: existingProfile.createdAt,
      updatedAt: timestamp,
    };

    return structuredClone(
      await this.resumeProfileRepository.update(
        withOwnLatex(profile, masterProfile),
      ),
    );
  }

  async delete(workspaceId: string, profileId: string): Promise<void> {
    const normalizedWorkspaceId = this.normalizeWorkspaceId(workspaceId);
    const normalizedProfileId = this.normalizeProfileId(profileId);
    const existingProfile = await this.resumeProfileRepository.findById(
      normalizedWorkspaceId,
      normalizedProfileId,
    );

    if (!existingProfile) {
      throw new NotFoundException('Resume profile not found.');
    }

    await this.resumeProfileRepository.delete(
      normalizedWorkspaceId,
      normalizedProfileId,
    );
  }

  async listVersions(
    workspaceId: string,
    profileId: string,
  ): Promise<ResumeVersion[]> {
    await this.requireProfile(workspaceId, profileId);

    const versions = await this.resumeProfileRepository.listVersions(
      this.normalizeWorkspaceId(workspaceId),
      this.normalizeProfileId(profileId),
    );

    return versions.map((version) => this.presentVersion(version));
  }

  async createVersion(
    workspaceId: string,
    profileId: string,
    input: CreateResumeVersionInput,
  ): Promise<ResumeVersion> {
    const normalizedWorkspaceId = this.normalizeWorkspaceId(workspaceId);
    const normalizedProfileId = this.normalizeProfileId(profileId);
    const resumeProfile = await this.requireProfile(
      normalizedWorkspaceId,
      normalizedProfileId,
    );
    const masterProfile = await this.careerProfileService.findByWorkspace(
      normalizedWorkspaceId,
    );

    if (!masterProfile) {
      throw new ResumeProfileValidationError(
        'A master career profile is required before creating a resume version.',
      );
    }

    this.validatePriorityIdsAgainstMaster(resumeProfile, masterProfile);

    const selectedRecordIds =
      input.selectedRecordIds ?? this.buildSelectedRecordIds(resumeProfile);
    const timestamp = new Date().toISOString();

    // The document is frozen with the version so it never depends on the
    // current Resume Profile again. The server owns this key: whatever a
    // client sent under it is overwritten.
    const document = buildCreationDocument(
      masterProfile,
      resumeProfile,
      input.artifactMetadata?.createdFrom === 'job_radar'
        ? 'targeted_resume'
        : 'manual',
    );

    const version: ResumeVersion = {
      id: randomUUID(),
      workspaceId: normalizedWorkspaceId,
      resumeProfileId: normalizedProfileId,
      targetCompany: this.trimOptional(input.targetCompany),
      targetRole: this.trimOptional(input.targetRole),
      masterProfileSnapshot: structuredClone(masterProfile),
      selectedRecordIds,
      templateVersion: this.trimOptional(input.templateVersion),
      outputFormat: this.normalizeOutputFormat(input.outputFormat),
      jobAnalysisEvidence: input.jobAnalysisEvidence
        ? structuredClone(input.jobAnalysisEvidence)
        : undefined,
      matchResult: input.matchResult
        ? structuredClone(input.matchResult)
        : undefined,
      confidence: input.confidence,
      explanation: this.trimOptional(input.explanation),
      artifactMetadata: structuredClone({
        ...(input.artifactMetadata ?? {}),
        [DOCUMENT_KEY]: document,
      }),
      createdAt: timestamp,
    };

    return this.presentVersion(
      await this.resumeProfileRepository.createVersion(version),
    );
  }

  async findVersionById(
    workspaceId: string,
    profileId: string,
    versionId: string,
  ): Promise<ResumeVersion | undefined> {
    await this.requireProfile(workspaceId, profileId);

    const version = await this.resumeProfileRepository.findVersionById(
      this.normalizeWorkspaceId(workspaceId),
      this.normalizeProfileId(profileId),
      this.normalizeVersionId(versionId),
    );

    return version ? this.presentVersion(version) : undefined;
  }

  /**
   * Read-only review of what a version selected and why, built only from the
   * version's own data (see selection-review.ts).
   */
  async getSelectionReview(
    workspaceId: string,
    profileId: string,
    versionId: string,
  ): Promise<ResumeSelectionReview> {
    const version = await this.findVersionById(
      workspaceId,
      profileId,
      versionId,
    );
    if (!version) throw new NotFoundException('Resume version not found.');
    return buildSelectionReview(version);
  }

  /**
   * Create a NEW version from a base version with a changed record selection.
   * The base is never modified. The revision keeps the base's frozen profile
   * snapshot and targeting context (it does not re-snapshot the current master
   * profile, and works after the master has changed), and it never touches any
   * application: switching which version an application uses stays an explicit
   * user action.
   */
  async createRevision(
    workspaceId: string,
    profileId: string,
    baseVersionId: string,
    input: CreateResumeVersionRevisionInput,
  ): Promise<ResumeVersion> {
    const base = await this.findVersionById(
      workspaceId,
      profileId,
      baseVersionId,
    );
    if (!base) throw new NotFoundException('Resume version not found.');

    const selection = this.normalizeSelectionAgainstSnapshot(
      base,
      input.selectedRecordIds,
    );
    const document = buildRevisionDocument(
      base,
      selection,
      input.documentMode === 'generate' ? 'generate' : 'auto',
    );

    // Context travels with the revision; the server owns the document key.
    const metadata = withoutDocument(base.artifactMetadata) ?? {};

    const revision: ResumeVersion = {
      id: randomUUID(),
      workspaceId: this.normalizeWorkspaceId(workspaceId),
      resumeProfileId: this.normalizeProfileId(profileId),
      targetCompany: base.targetCompany,
      targetRole: base.targetRole,
      masterProfileSnapshot: structuredClone(base.masterProfileSnapshot),
      selectedRecordIds: selection,
      templateVersion: base.templateVersion,
      outputFormat: base.outputFormat,
      jobAnalysisEvidence: base.jobAnalysisEvidence
        ? structuredClone(base.jobAnalysisEvidence)
        : undefined,
      matchResult: base.matchResult
        ? structuredClone(base.matchResult)
        : undefined,
      confidence: base.confidence,
      explanation: base.explanation,
      artifactMetadata: structuredClone({
        ...metadata,
        revisedFromVersionId: base.id,
        [DOCUMENT_KEY]: document,
      }),
      createdAt: new Date().toISOString(),
    };

    return this.presentVersion(
      await this.resumeProfileRepository.createVersion(revision),
    );
  }

  /** Only ids that exist in the base version's frozen snapshot, deduplicated. */
  private normalizeSelectionAgainstSnapshot(
    base: ResumeVersion,
    requested: SelectedRecordIds | undefined,
  ): SelectedRecordIds {
    const allowed = selectableIds(base);
    const result = emptySelection();
    for (const field of Object.keys(allowed) as (keyof SelectedRecordIds)[]) {
      const ids = requested?.[field];
      if (ids === undefined) continue;
      if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')) {
        throw new ResumeProfileValidationError(
          `selectedRecordIds.${field} must be a list of ids.`,
        );
      }
      const known = new Set(allowed[field]);
      const unique = [...new Set(ids)];
      if (unique.some((id) => !known.has(id))) {
        throw new ResumeProfileValidationError(
          `selectedRecordIds.${field} contains an ID that is not in this version's profile snapshot.`,
        );
      }
      result[field] = unique;
    }
    return result;
  }

  /**
   * A stored version as the API returns it: a defensive copy with the
   * server-owned document lifted out of artifactMetadata into `document`.
   */
  private presentVersion(version: ResumeVersion): ResumeVersion {
    const copy = structuredClone(version);
    const document = readVersionDocument(copy.artifactMetadata);
    copy.artifactMetadata = withoutDocument(copy.artifactMetadata);
    return document ? { ...copy, document } : copy;
  }

  private async requireProfile(
    workspaceId: string,
    profileId: string,
  ): Promise<ResumeProfile> {
    const profile = await this.findById(workspaceId, profileId);

    if (!profile) {
      throw new NotFoundException('Resume profile not found.');
    }

    return profile;
  }

  private buildSelectedRecordIds(
    resumeProfile: ResumeProfile,
  ): SelectedRecordIds {
    return {
      projectIds: [...resumeProfile.priorityProjectIds],
      skillIds: [...resumeProfile.prioritySkillIds],
      experienceIds: [...resumeProfile.priorityExperienceIds],
      achievementIds: [...resumeProfile.priorityAchievementIds],
      certificationIds: [...resumeProfile.priorityCertificationIds],
    };
  }

  private validatePriorityIdsAgainstMaster(
    resumeProfile: ResumeProfile,
    masterProfile: MasterCareerProfile,
  ): void {
    // Each priority list may only reference records of its own type.
    const idsByField = masterIdsByField(masterProfile);
    for (const field of PRIORITY_FIELDS) {
      for (const id of resumeProfile[field]) {
        if (!idsByField[field].has(id)) {
          throw new ResumeProfileValidationError(
            `${field} contains an ID that is not in the master career profile.`,
          );
        }
      }
    }

    const allMasterIds = allMasterRecordIds(masterProfile);
    for (const rule of resumeProfile.highlightRules) {
      if (!allMasterIds.has(rule.recordId)) {
        throw new ResumeProfileValidationError(
          'highlightRules contains an ID that is not in the master career profile.',
        );
      }
    }
  }

  private trimOptional(value: string | undefined): string | undefined {
    const trimmed = value?.trim();

    if (!trimmed) {
      return undefined;
    }

    return trimmed;
  }

  private normalizeWorkspaceId(workspaceId: string): string {
    const normalizedWorkspaceId = workspaceId.trim();

    if (!normalizedWorkspaceId) {
      throw new ResumeProfileValidationError('workspaceId is required.');
    }

    if (!uuidPattern.test(normalizedWorkspaceId)) {
      throw new ResumeProfileValidationError('workspaceId must be a UUID.');
    }

    return normalizedWorkspaceId;
  }

  private normalizeProfileId(profileId: string): string {
    const normalizedProfileId = profileId.trim();

    if (!normalizedProfileId) {
      throw new ResumeProfileValidationError('profileId is required.');
    }

    if (!uuidPattern.test(normalizedProfileId)) {
      throw new ResumeProfileValidationError('profileId must be a UUID.');
    }

    return normalizedProfileId;
  }

  private normalizeVersionId(versionId: string): string {
    const normalizedVersionId = versionId.trim();

    if (!normalizedVersionId) {
      throw new ResumeProfileValidationError('versionId is required.');
    }

    if (!uuidPattern.test(normalizedVersionId)) {
      throw new ResumeProfileValidationError('versionId must be a UUID.');
    }

    return normalizedVersionId;
  }

  private normalizeInput(
    input: ResumeProfileInput,
  ): Omit<ResumeProfile, 'id' | 'workspaceId' | 'createdAt' | 'updatedAt'> {
    const profile = structuredClone(input);
    const name = profile.name.trim();

    if (!name) {
      throw new ResumeProfileValidationError('name is required.');
    }

    return {
      name,
      roleFocus: this.trimOptional(profile.roleFocus),
      visibleSections: this.normalizeSections(profile.visibleSections ?? []),
      sectionOrder: this.normalizeSections(profile.sectionOrder ?? []),
      summaryGuidance: this.trimOptional(profile.summaryGuidance),
      highlightRules: this.normalizeHighlightRules(
        profile.highlightRules ?? [],
      ),
      priorityProjectIds: this.normalizeUuidList(profile.priorityProjectIds),
      prioritySkillIds: this.normalizeUuidList(profile.prioritySkillIds),
      priorityExperienceIds: this.normalizeUuidList(
        profile.priorityExperienceIds,
      ),
      priorityAchievementIds: this.normalizeUuidList(
        profile.priorityAchievementIds,
      ),
      priorityCertificationIds: this.normalizeUuidList(
        profile.priorityCertificationIds,
      ),
      templateId: this.trimOptional(profile.templateId),
      styleSettings: profile.styleSettings ?? {},
      latexSource: this.trimOptional(profile.latexSource),
    };
  }

  private normalizeSections(sections: ResumeSection[]): ResumeSection[] {
    const normalizedSections = sections.filter((section) =>
      resumeSectionSet.has(section),
    );

    if (normalizedSections.length !== sections.length) {
      throw new ResumeProfileValidationError(
        'visibleSections and sectionOrder must use supported resume sections.',
      );
    }

    return normalizedSections;
  }

  private normalizeHighlightRules(rules: HighlightRule[]): HighlightRule[] {
    return rules.map((rule) => {
      if (!uuidPattern.test(rule.recordId)) {
        throw new ResumeProfileValidationError(
          'highlightRules.recordId must be a UUID.',
        );
      }

      return {
        recordId: rule.recordId,
        emphasis: rule.emphasis,
        keywordHints: rule.keywordHints
          ?.map((hint) => hint.trim())
          .filter(Boolean),
      };
    });
  }

  private normalizeUuidList(ids: string[] | undefined): string[] {
    const normalizedIds = ids ?? [];

    if (normalizedIds.some((id) => !uuidPattern.test(id))) {
      throw new ResumeProfileValidationError(
        'Priority record IDs must be UUIDs.',
      );
    }

    return normalizedIds;
  }

  private normalizeOutputFormat(
    outputFormat: ResumeOutputFormat | undefined,
  ): ResumeOutputFormat {
    if (!outputFormat) {
      return 'html';
    }

    if (!['html', 'latex', 'pdf'].includes(outputFormat)) {
      throw new ResumeProfileValidationError(
        'outputFormat must be html, latex, or pdf.',
      );
    }

    return outputFormat;
  }
}
