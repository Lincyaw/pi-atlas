// Loads the tables in data/ and joins them into the points of the map: one per person, and one per posting that names no PI.
const TABLES = ['institutions', 'people', 'postings', 'groups', 'honors', 'topics', 'collaborations'];
export const POSTING_STATUSES = ['open', 'rolling', 'group', 'unverified', 'closed'];
export const LEAD_STATUSES = ['potential', 'inactive'];
export const STATUSES = [...POSTING_STATUSES, ...LEAD_STATUSES];
export const LEVELS = [0, 1, 2, 3, 4];

/** The display level of a sum of honour tiers: 0, 1, 2, 3–4, 5 and above. */
export function levelOf(tierSum) {
  return tierSum >= 5 ? 4 : tierSum >= 3 ? 3 : tierSum;
}

async function fetchTable(name) {
  const response = await fetch(`data/${name}.json`);
  if (!response.ok) throw new Error(`data/${name}.json: ${response.status}`);
  return response.json();
}

function indexById(records) {
  return new Map(records.map((record) => [record.id, record]));
}

/** Lower case without accents, so that "Capkun" finds "Čapkun". */
export function normalize(value) {
  return value.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function textValues(text) {
  return text ? [text.zh, text.en].filter(Boolean) : [];
}

function institutionTerms(institution) {
  return [...textValues(institution.name), institution.short, ...(institution.aliases ?? [])].filter(Boolean);
}

function topicsOf(records) {
  return new Set(records.flatMap((record) => record.topics ?? []));
}

/** Each person's co-authors in the dataset, most joint papers first. */
function collaboratorsByPerson(collaborations) {
  const index = new Map();
  for (const { id: pair, people: [a, b], papers, first_year: firstYear, last_year: lastYear } of collaborations) {
    for (const [self, other] of [[a, b], [b, a]]) {
      if (!index.has(self)) index.set(self, []);
      index.get(self).push({ id: other, pair, papers, firstYear, lastYear });
    }
  }
  for (const list of index.values()) list.sort((x, y) => y.papers - x.papers || y.lastYear - x.lastYear);
  return index;
}

export async function loadModel() {
  const [institutionList, peopleList, postingList, groupList, honorList, topicList, collaborationList] = await Promise.all(TABLES.map(fetchTable));
  const institutions = indexById(institutionList);
  const groups = indexById(groupList);
  const honors = indexById(honorList);
  const people = indexById(peopleList);
  const topics = indexById(topicList);
  const collaborators = collaboratorsByPerson(collaborationList);

  const postingsByPerson = new Map();
  for (const posting of postingList) {
    for (const member of posting.people ?? []) {
      if (!postingsByPerson.has(member.id)) postingsByPerson.set(member.id, []);
      postingsByPerson.get(member.id).push(posting);
    }
  }

  const placeOf = (ids) => ids.map((id) => institutions.get(id)).find((institution) => institution.coordinates);

  const entries = [];
  for (const person of peopleList) {
    const postings = postingsByPerson.get(person.id) ?? [];
    const personHonors = (person.honors ?? []).map((entry) => ({ ...entry, honor: honors.get(entry.id) }));
    const statuses = postings.map((posting) => POSTING_STATUSES.indexOf(posting.status));
    const personInstitutions = person.institutions.map((id) => institutions.get(id));
    entries.push({
      id: person.id,
      kind: 'person',
      person,
      postings,
      lead: person.lead,
      honors: personHonors,
      groups: (person.groups ?? []).map((id) => groups.get(id)),
      institutions: personInstitutions,
      anchor: placeOf(person.institutions) ?? placeOf(postings.flatMap((posting) => posting.institutions)),
      status: statuses.length ? POSTING_STATUSES[Math.min(...statuses)] : person.lead.status,
      level: levelOf(personHonors.reduce((sum, entry) => sum + entry.honor.tier, 0)),
      fellow: personHonors.some((entry) => entry.honor.fellow),
      topics: topicsOf([person, ...postings]),
      collaborators: collaborators.get(person.id) ?? [],
      search: normalize([
        person.name.en, person.name.zh, person.name.native, ...(person.aliases ?? []),
        ...personInstitutions.flatMap(institutionTerms),
        ...(person.groups ?? []).flatMap((id) => textValues(groups.get(id).name)),
        ...personHonors.map((entry) => entry.honor.short),
      ].filter(Boolean).join(' ')),
    });
  }
  for (const posting of postingList.filter((candidate) => !candidate.people)) {
    const group = groups.get(posting.group);
    const postingInstitutions = posting.institutions.map((id) => institutions.get(id));
    entries.push({
      id: posting.id,
      kind: 'unit',
      group,
      postings: [posting],
      honors: [],
      groups: [group],
      institutions: postingInstitutions,
      anchor: placeOf(posting.institutions),
      status: posting.status,
      level: 0,
      fellow: false,
      topics: topicsOf([posting]),
      collaborators: [],
      search: normalize([...textValues(group.name), ...postingInstitutions.flatMap(institutionTerms), ...textValues(posting.title)].join(' ')),
    });
  }
  return { entries, entriesById: new Map(entries.map((entry) => [entry.id, entry])), institutions, people, postings: postingList, topics };
}

/** The institution whose QS rank stands for this one: a campus takes its university's. */
export function rankedInstitution(institution, institutions) {
  return institution.qs_cs ? institution : institution.parent ? institutions.get(institution.parent) : institution;
}
