/** Indian states and union territories with GST state codes. Usage: getStateByGstCode('29')?.name → "Karnataka" */

export type IndianState = {
  gstCode: string;
  iso: string;
  name: string;
  type: 'state' | 'ut';
};

const state = (gstCode: string, iso: string, name: string): IndianState => ({
  gstCode,
  iso,
  name,
  type: 'state',
});

const ut = (gstCode: string, iso: string, name: string): IndianState => ({
  gstCode,
  iso,
  name,
  type: 'ut',
});

/** All 28 states and 8 union territories, ordered by GST state code. */
export const INDIAN_STATES: readonly IndianState[] = [
  ut('01', 'JK', 'Jammu and Kashmir'),
  state('02', 'HP', 'Himachal Pradesh'),
  state('03', 'PB', 'Punjab'),
  ut('04', 'CH', 'Chandigarh'),
  state('05', 'UK', 'Uttarakhand'),
  state('06', 'HR', 'Haryana'),
  ut('07', 'DL', 'Delhi'),
  state('08', 'RJ', 'Rajasthan'),
  state('09', 'UP', 'Uttar Pradesh'),
  state('10', 'BR', 'Bihar'),
  state('11', 'SK', 'Sikkim'),
  state('12', 'AR', 'Arunachal Pradesh'),
  state('13', 'NL', 'Nagaland'),
  state('14', 'MN', 'Manipur'),
  state('15', 'MZ', 'Mizoram'),
  state('16', 'TR', 'Tripura'),
  state('17', 'ML', 'Meghalaya'),
  state('18', 'AS', 'Assam'),
  state('19', 'WB', 'West Bengal'),
  state('20', 'JH', 'Jharkhand'),
  state('21', 'OD', 'Odisha'),
  state('22', 'CG', 'Chhattisgarh'),
  state('23', 'MP', 'Madhya Pradesh'),
  state('24', 'GJ', 'Gujarat'),
  ut('26', 'DH', 'Dadra and Nagar Haveli and Daman and Diu'),
  state('27', 'MH', 'Maharashtra'),
  state('29', 'KA', 'Karnataka'),
  state('30', 'GA', 'Goa'),
  ut('31', 'LD', 'Lakshadweep'),
  state('32', 'KL', 'Kerala'),
  state('33', 'TN', 'Tamil Nadu'),
  ut('34', 'PY', 'Puducherry'),
  ut('35', 'AN', 'Andaman and Nicobar Islands'),
  state('36', 'TS', 'Telangana'),
  state('37', 'AP', 'Andhra Pradesh'),
  ut('38', 'LA', 'Ladakh'),
];

/** Find a state/UT by its 2-digit GST state code. */
export function getStateByGstCode(code: string): IndianState | undefined {
  return INDIAN_STATES.find((s) => s.gstCode === code);
}
