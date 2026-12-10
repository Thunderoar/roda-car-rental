const classes = /^(?:A[1]?|B[12]?|C|DA?|E[12]?|[FGHI])$/;
const months = /JAN(?:UARI|UARY)?|FEB(?:RUARI|RUARY)?|MAC|MAR(?:CH)?|APR(?:IL)?|MEI|MAY|JUN(?:E)?|JUL(?:AI|Y)?|OGOS|AUG(?:UST)?|SEP(?:TEMBER|T)?|OKT(?:OBER)?|OCT(?:OBER)?|NOV(?:EMBER)?|DIS(?:EMBER)?|DEC(?:EMBER)?/i;
const monthNumbers = ['JAN', 'FEB', 'MAC MAR', 'APR', 'MEI MAY', 'JUN', 'JUL', 'OGO AUG', 'SEP', 'OKT OCT', 'NOV', 'DIS DEC'].map(names => names.split(' '));
const dates = new RegExp(String.raw`\b(?:\d{4}[./-]\d{1,2}[./-]\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{4}|\d{1,2}\s+(?:${months.source})\s+\d{4})\b`, 'gi');
const identityLabel = /\b(?:PENGENALAN|IDENTITY|IDENTIFICATION|MYKAD|PASSPORT|PASPORT|ID\s*(?:NO|NUMBER))\b/i;
const title = /LESEN\s*(?:BELAJAR\s+)?MEMAND[UY]|(?:LEARNER'?S\s+|PROBATIONARY\s+)?DRIVING\s+LICEN[CS]E/i;
const renewal = /SLIP\s+PEMBAHARUAN|RENEWAL\s+SLIP/i;
const holderLabel = /^(?:NAMA(?: PEMANDU)?|NAME(?: OF (?:DRIVER|HOLDER))?|HOLDER(?:'S)? NAME)\b/i;
const categoryLabel = /^(?:KELAS(?: LESEN)?|(?:LICEN[CS]E )?CLASS(?:ES)?|CATEGORIES|CATEGORY)\b/i;
const validityLabel = /^(?:TEMPOH(?: SAH)?|VALIDITY|TARIKH KUAT\s*KUASA)\b/i;
const expiryLabel = /^(?:TARIKH (?:TAMAT(?: TEMPOH)?|LUPUT)|SAH (?:HINGGA|SEHINGGA)|EXPIR(?:Y|ATION)(?: DATE)?|VALID (?:THROUGH|UNTIL|TO))\b/i;
const numberLabel = /^(?:NO\.? (?:SIRI(?: LESEN)?|LESEN(?: MEMANDU)?)|(?:DRIVING )?LICEN[CS]E (?:SERIAL (?:NO\.?|NUMBER)|NO\.?|NUMBER))\b/i;
const typeLabel = /^(?:JENIS(?: LESEN)?|LICEN[CS]E TYPE|TYPE OF LICEN[CS]E)\b/i;
const nextField = /^(?:MALAYSIA|ALAMAT|ADDRESS|TARIKH LAHIR|DATE OF BIRTH|WARGANEGARA|NATIONALITY|NO\.|TEMP[O0]H|VALIDITY|KELAS|CLASS|NAMA|NAME|JENIS)\b/i;
const clean = value => value.normalize('NFKC').replace(/[–—]/g, '-').trim().replace(/\s+/g, ' ');

function readableDate(value, country) {
    const words = value.split(/\s+/);
    const parts = value.split(/[./-]/);
    let year, month, day;
    if (words.length === 3) {
        const index = monthNumbers.findIndex(names => names.includes(words[1].slice(0, 3).toUpperCase()));
        if (index === -1) return;
        [day, year] = [words[0], words[2]];
        month = String(index + 1);
    } else if (parts.length === 3) {
        const yearFirst = parts[0].length === 4;
        [year, month, day] = yearFirst ? parts : country === 'US' ? [parts[2], parts[0], parts[1]] : parts.reverse();
        if (!yearFirst && !country && +day <= 12 && +month <= 12) return;
    } else return;
    const iso = [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-');
    const date = new Date(iso + 'T00:00:00Z');
    if (+year >= 1990 && +year <= 2150 && !Number.isNaN(+date) && date.toISOString().slice(0, 10) === iso) return iso;
}

function documentDate(value, range, country) {
    const found = [...new Set(value.match(dates) || [])].map(part => readableDate(part, country));
    if (!range && found.length === 1) return found[0];
    if (range && found.length === 2 && found[0] && found[1] && found[0] < found[1]) return found[1];
}

function licenceClass(value, country) {
    const text = value.toUpperCase().trim();
    if (country !== 'MY') return /^[A-Z0-9]{1,5}(?:[\s,;/]+[A-Z0-9]{1,5}){0,5}$/.test(text) && text.length <= 24 ? text : '';
    const cells = text.split(/[\s.,;/]+/);
    const codes = [];
    for (const cell of cells) {
        const pieces = cell.match(/A1|B[12]|DA|E[12]|[A-I]/g) || [];
        if (pieces.join('') !== cell || !pieces.length || !pieces.every(code => classes.test(code))) return '';
        codes.push(...pieces);
    }
    return codes.length && codes.length <= 6 && new Set(codes).size === codes.length ? codes.join(' ') : '';
}

const fieldValues = {
    driverName: value => /^[\p{L}\p{M}'][\p{L}\p{M} .’'@/,\-]+$/u.test(value) && new TextEncoder().encode(value).length <= 120
        && value.split(/\s+/).length >= 2 && !nextField.test(value) ? value : '',
    licence: value => /^[A-Z0-9][A-Z0-9 -]{2,29}$/i.test(value) && /\d/.test(value) && !/^\d{6}[ -]?\d{2}[ -]?\d{4}$/.test(value) ? value : '',
    licenceType: value => {
        const types = [
            ['Full', /\b(?:CDL|KOMPETEN|COMPETENT|FULL)\b/i],
            ['Probationary', /\b(?:PDL|PERCUBAAN|PROBATIONARY)\b/i],
            ['Learner', /\b(?:LDL|BELAJAR|LEARNER)\b/i],
            ['Other', /\b(?:VOCATIONAL|VOKASIONAL|GDL|PSV|OTHER|LAIN-LAIN)\b/i]
        ];
        const found = types.filter(([, pattern]) => pattern.test(value));
        return found.length === 1 ? found[0][0] : '';
    }
};

// Text-only support for conventional explicit labels. Malaysian cards also use the positions below.
export function licencePhotoFields(text) {
    if (!title.test(text)) return {};
    const lines = text.split(/\r?\n/).map(clean).filter(Boolean);
    const lookup = (label, skip = () => false) => {
        const line = lines.find(item => label.test(item) && !skip(item));
        return line ? clean(line.replace(label, '').replace(/^[\s:|/.\-]+/, '').replace(label, '').replace(/^[\s:|/.\-]+/, '')) : '';
    };
    const fields = {};
    const issued = lookup(/^(?:NEGARA PENGELUAR|ISSUING COUNTRY|COUNTRY(?: OF ISSUE)?)\b/i).toUpperCase();
    if (/^[A-Z]{2}$/.test(issued)) fields.country = issued;
    else if (/^MALAYSIA\b/.test(issued) || /\b(?:LESEN\s+(?:BELAJAR\s+)?MEMANDU\s+MALAYSIA|MALAYSIAN\s+(?:LEARNER'?S\s+)?DRIVING\s+LICEN[CS]E)\b/i.test(text)) fields.country = 'MY';
    else if (/^SINGAPORE\b/.test(issued)) fields.country = 'SG';
    const name = fieldValues.driverName(lookup(holderLabel));
    const number = fieldValues.licence(lookup(numberLabel, item => identityLabel.test(item)));
    const expiry = documentDate(lookup(expiryLabel), false, fields.country) || documentDate(lookup(validityLabel), true, fields.country);
    const category = licenceClass(lookup(categoryLabel), fields.country);
    const type = fieldValues.licenceType(lookup(typeLabel));
    if (name) fields.driverName = name;
    if (number && !renewal.test(text)) fields.licence = number;
    if (expiry) fields.expiry = expiry;
    if (category) fields.licenceClass = category;
    if (type) fields.licenceType = type;
    return fields;
}

export function licenceOcrLines(data, width, height, offset = 0) {
    const words = (data.blocks || []).flatMap(block => block.paragraphs.flatMap(paragraph => paragraph.lines.flatMap(line => line.words)))
        .map(word => ({
            text: clean(word.text), score: word.confidence,
            x: word.bbox.x0 / width, right: word.bbox.x1 / width,
            y: ((word.bbox.y0 + word.bbox.y1) / 2 + offset) / height,
            height: (word.bbox.y1 - word.bbox.y0) / height
        })).filter(word => word.text && word.height > 0 && word.height < .12);
    words.sort((a, b) => a.y - b.y);
    const rows = [];
    for (const word of words) {
        const row = rows.find(row => Math.abs(row.y - word.y) < Math.max(.005, Math.min(row.height, word.height) * .52));
        if (row) row.words.push(word);
        else rows.push({ y: word.y, height: word.height, words: [word] });
    }
    return rows.map(row => row.words.sort((a, b) => a.x - b.x)).map(words => ({
        words, x: words[0].x, y: words[0].y, text: words.map(word => word.text).join(' ')
    }));
}

const useful = words => words.filter(word => /[\p{L}\p{N}]/u.test(word.text));
const phrase = words => words.map(word => word.text).join(' ');
const score = words => Math.min(...useful(words).map(word => word.score), 100);
const cover = (row, left, right) => row.words.filter(word => word.x >= left && word.x < right);
const average = words => {
    const seen = useful(words);
    return seen.reduce((sum, word) => sum + word.score, 0) / Math.max(1, seen.length);
};

function locate(rows, pattern) {
    for (const row of rows) {
        for (let index = 0; index < row.words.length; index++) {
            const text = phrase(row.words.slice(index));
            const label = text.match(pattern)?.[0];
            if (label && row.words[index].score >= 55) return { row, index, x: row.words[index].x, label };
        }
    }
}

export function describeLicenceLayout(rows) {
    const header = rows.filter(row => row.y < .31).flatMap(row => row.words.filter(word => word.score >= 43));
    const headerText = phrase(header);
    const hasTitle = title.test(headerText);
    const country = header.some(word => /^MALAYSIAN?$/i.test(word.text) && word.score >= 75);
    const type = hasTitle ? fieldValues.licenceType(headerText) : '';
    return {
        malaysian: country && hasTitle,
        hasTitle,
        renewal: hasTitle && renewal.test(headerText),
        type,
        nationality: locate(rows, /^(?:WARGANEGARA|NATIONALITY)\b/i),
        name: locate(rows, holderLabel),
        identity: locate(rows, /^(?:NO\.? PENGENALAN|IDENTITY\s+(?:NO|NUMBER)|NO\.? KAD PENGENALAN)\b/i)
    };
}

function candidate(value, words) {
    return value && useful(words).length ? { value, score: score(words), average: average(words), words } : null;
}

function column(rows, anchor, right, depth) {
    const following = rows.filter(row => row.y > anchor.row.y + .012 && row.y < anchor.row.y + depth);
    return following.map(row => cover(row, anchor.x - .032, right)).filter(words => useful(words).length);
}

function valueRows(rows, anchor, right, depth = .09) {
    const tail = phrase(anchor.row.words.slice(anchor.index)).slice(anchor.label.length);
    const content = tail.replace(/^[\s:|/.-]+/, '');
    const companion = content.replace(/^(?:CLASS(?:ES)?|VALIDITY|NAME|EXPIRY(?: DATE)?|LICEN[CS]E TYPE)\b\s*[:/.-]?\s*/i, '');
    const remainder = companion.split(/\s+(?:ALAMAT|ADDRESS|NO\.? PENGENALAN|IDENTITY NO)\b/i)[0].trim();
    const inline = remainder && !identityLabel.test(remainder) ? cover(anchor.row, anchor.x - .002, right).filter(word => remainder.includes(word.text)) : [];
    const below = column(rows, anchor, right, depth);
    return inline.length ? [inline, ...below] : below;
}

function findCandidates(rows, layout, slip) {
    const fields = {};
    const find = (key, pattern, convert, depth) => {
        const anchor = locate(rows, pattern);
        if (!anchor) return;
        const adjacent = layout.identity?.x;
        const right = adjacent > anchor.x + .12 ? adjacent - .02 : Math.min(.95, anchor.x + .55);
        const groups = valueRows(rows, anchor, right, depth);
        // A watermark can sit between a label and its value. Consider only validated rows in the same column.
        for (const words of groups) {
            const raw = phrase(words);
            if (nextField.test(raw)) break;
            if (words[0].y - anchor.row.y > .012 && words[0].x - anchor.x > .067) continue;
            const hit = candidate(convert(raw), words);
            if (hit) {
                fields[key] = hit;
                break;
            }
        }
    };
    find('licenceClass', categoryLabel, raw => licenceClass(raw, 'MY'));
    find('expiry', expiryLabel, raw => documentDate(raw, false, 'MY'));
    if (!fields.expiry) find('expiry', validityLabel, raw => documentDate(raw, true, 'MY'), .12);
    if (!slip) find('licence', numberLabel, raw => fieldValues.licence(raw));
    if (!slip) find('licenceType', typeLabel, raw => fieldValues.licenceType(raw));

    const name = layout.name;
    const nationality = layout.nationality;
    if (name) {
        const right = layout.identity?.x > name.x + .12 ? layout.identity.x - .02 : Math.min(.97, name.x + .65);
        const classRow = locate(rows, categoryLabel)?.row;
        const top = valueRows(rows, name, right, .119);
        const groups = top.filter(words => !nextField.test(phrase(words)) && (!classRow || words[0].y < classRow.y - .012));
        const first = groups[0] || [];
        const second = groups[1];
        // A renewal slip can wrap a name onto a second line. Keep a doubtful line in the score.
        const words = slip && second && second[0].y - first[0].y < .083 && Math.abs(second[0].x - first[0].x) < .045
            ? [...first, ...second] : first;
        fields.driverName = candidate(fieldValues.driverName(phrase(words)), words);
    } else if (nationality && layout.identity) {
        const above = rows.filter(row => nationality.row.y - row.y > .02 && nationality.row.y - row.y < .125).at(-1);
        const words = above && cover(above, nationality.x - .045, Math.min(.96, nationality.x + .56));
        if (words?.length && Math.abs(words[0].x - nationality.x) < .045 && /^[\p{Lu}\p{M} .’'@/,\-]+$/u.test(phrase(words))) {
            fields.driverName = candidate(fieldValues.driverName(phrase(words)), words);
        }
    }
    return fields;
}

export function readLicenceFields(passes) {
    const observations = passes.map(pass => ({ ...pass, layout: describeLicenceLayout(pass.rows) }));
    const known = observations.some(({ layout }) => layout.malaysian)
        || observations.some(({ layout }) => layout.hasTitle) && observations.some(pass => pass.issuer === 'MY');
    const fields = {};
    if (known) {
        fields.country = 'MY';
        const slip = observations.some(({ layout }) => layout.renewal);
        const candidates = observations.map(({ rows, layout }) => findCandidates(rows, layout, slip));
        const explicitTypes = observations.map(({ layout, type }) => type || (layout.malaysian && layout.type)).filter(Boolean);
        if (!slip && new Set(explicitTypes).size === 1) fields.licenceType = explicitTypes[0];
        for (const key of ['driverName', 'licenceClass', 'expiry', 'licence', 'licenceType']) {
            if (slip && ['licence', 'licenceType'].includes(key)) continue;
            const strict = key === 'driverName' || key === 'licence';
            const entries = candidates.map(item => item[key]).filter(hit => hit && hit.score >= (strict ? 70 : 57));
            const values = new Set(entries.map(hit => hit.value.toUpperCase()));
            if (key === 'driverName' && slip && values.size > 1) {
                const complete = entries.find(hit => entries.filter(other => other.value.toUpperCase() === hit.value.toUpperCase()).length >= 2);
                if (complete && entries.every(hit => orderedNamePart(hit.value, complete.value))) fields.driverName = complete.value;
            }
            if (values.size !== 1 || (fields[key] && fields[key] !== entries[0].value)) {
                if (key === 'licenceType' && entries.length) delete fields[key];
                continue;
            }
            if (entries.length >= 2 || (!strict && entries[0].score >= 80 && entries[0].average >= 85)) fields[key] = entries[0].value;
        }
        return fields;
    }

    if (!observations.every(pass => pass.confidence >= 65)) return {};
    const submissions = observations.map(pass => licencePhotoFields(pass.text));
    // Explicit fields on other licence layouts still need agreement between image readings.
    for (const [key, value] of Object.entries(submissions[0] || {})) {
        if (submissions.every(item => item[key]?.toUpperCase() === value.toUpperCase())) fields[key] = value;
    }
    return fields;
}

export function licenceClassTarget(passes) {
    const candidates = passes.map(pass => {
        const layout = describeLicenceLayout(pass.rows);
        return findCandidates(pass.rows, layout, layout.renewal).licenceClass;
    }).filter(hit => hit && hit.score >= 35);
    if (!candidates.length || new Set(candidates.map(hit => hit.value)).size !== 1) return null;
    const { value, words } = candidates.reduce((best, hit) => hit.score > best.score ? hit : best);
    const left = Math.max(0, Math.min(...words.map(word => word.x)) - .012);
    const right = Math.min(1, Math.max(...words.map(word => word.right)) + .018);
    const top = Math.max(0, Math.min(...words.map(word => word.y - word.height * .6)) - .005);
    const bottom = Math.min(1, Math.max(...words.map(word => word.y + word.height * .6)) + .005);
    return { left, top, right, bottom, value, matches: text => licenceClass(clean(text), 'MY') === value };
}

function orderedNamePart(part, whole) {
    const words = part.toUpperCase().split(' ');
    const full = whole.toUpperCase().split(' ');
    if (words[0] !== full[0] || words.at(-1) !== full.at(-1)) return false;
    let index = 0;
    for (const word of full) if (word === words[index]) index++;
    return index === words.length;
}
