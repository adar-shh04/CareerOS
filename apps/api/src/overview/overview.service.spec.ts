import { findTopGap } from './overview.service';

describe('findTopGap', () => {
  it('returns the missing skill most jobs require, spelled as the jobs spell it', () => {
    expect(
      findTopGap([
        {
          missingSkills: ['kubernetes', 'go'],
          requiredSkills: ['Kubernetes', 'Go'],
        },
        { missingSkills: ['kubernetes'], requiredSkills: ['Kubernetes'] },
      ]),
    ).toEqual({ skill: 'Kubernetes', jobs: 2 });
  });

  it('counts a skill once per job', () => {
    expect(
      findTopGap([{ missingSkills: ['Go', 'go'], requiredSkills: ['Go'] }]),
    ).toEqual({ skill: 'Go', jobs: 1 });
  });

  it('returns null when nothing is missing', () => {
    expect(
      findTopGap([{ missingSkills: [], requiredSkills: ['Go'] }]),
    ).toBeNull();
  });
});
