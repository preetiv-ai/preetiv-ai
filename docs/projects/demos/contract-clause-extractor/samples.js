// Invented contracts, labelled by hand. See parseGold in engine.js for the markup.
const SAMPLES = [
{name:'IT services agreement',src:`SERVICES AGREEMENT

This Agreement is dated {D:3 March 2026} and is made between {P:Kererū Digital Limited} (the "Supplier") and {P:Harbour and Vine Limited} (the "Client").

1. Term
1.1 This Agreement commences on {D:1 April 2026} and continues until {D:31 March 2027}, unless terminated earlier.

2. Services
2.1 The Supplier must:
(a) {O@Supplier:deliver the website described in Schedule 1 by {D:30 June 2026}};
(b) {O@Supplier:fix any critical fault within {D:two (2) Business Days} of being told about it}; and
(c) {O@Supplier:keep daily backups of the Client's data}.
2.2 The Supplier {N@Supplier:must not subcontract any part of the Services without the Client's written consent}.

3. Fees
3.1 The Client {O@Client:shall pay each valid invoice by the {D:20th of the month} following the invoice date}.
3.2 If the Client disputes an invoice, it {O@Client:must notify the Supplier within {D:10 Working Days}} and the Supplier {O@Supplier:must respond within {D:5 Working Days}}.
3.3 The Supplier {R@Supplier:may charge interest on overdue amounts}.

4. Termination
4.1 Either party {R@Either party:may end this Agreement by giving {D:30 days}' written notice}.
4.2 All Client data {O@Supplier:must be returned by the Supplier within {D:14 days} of termination}.`},
{name:'Residential tenancy',src:`TENANCY AGREEMENT

BETWEEN {P:Aroha Ngata} of 12 Rata Street, Nelson ("Landlord")
AND {P:Daniel Okafor} of 4 Quay Road, Richmond ("Tenant")

1. The tenancy
1.1 The tenancy starts on {D:15/02/2026} and is for a fixed term ending on {D:14 February 2027}.

2. Rent and bond
2.1 The Tenant {O@Tenant:must pay rent of $620 per week in advance}.
2.2 The Tenant {O@Tenant:agrees to pay a bond of $2,480 on or before {D:10 February 2026}}.
2.3 The Landlord {O@Landlord:must lodge the bond within {D:23 working days} after receiving it}.

3. Care of the property
3.1 The Tenant {O@Tenant:is responsible for keeping the property reasonably clean}.
3.2 The Tenant {N@Tenant:may not keep pets without the Landlord's written permission}.
3.3 It is the Tenant's duty {O@Tenant:to report damage as soon as possible}.
3.4 The Landlord {O@Landlord:will maintain the property in a reasonable state of repair}.

4. Access
4.1 The Landlord {R@Landlord:may inspect the property after giving {D:48 hours}' notice}, but {N@Landlord:must not inspect more than once in any {D:four weeks}}.`},
{name:'Mutual non-disclosure agreement',src:`MUTUAL NON-DISCLOSURE AGREEMENT

This Agreement takes effect on {D:July 9, 2026}.

Parties:
(1) {P:Southern Kelp Research Trust}, a charitable trust based in Dunedin ("Kelp Trust"); and
(2) {P:Orbit Marine Ltd}, a company based in Tauranga ("Orbit").

1. Confidential information
1.1 Each party {O@Both parties:shall keep the other's confidential information secret}.
1.2 Neither party {N@Either party:may disclose confidential information to a third party unless the law requires it}.
1.3 Orbit {O@Orbit:undertakes to store all sample data in New Zealand}.

2. Return of information
2.1 Upon written request, Kelp Trust {O@Kelp Trust:shall destroy or return all copies within {D:fifteen (15) days}}.
2.2 Copies held in routine backups {O@Not stated:must be deleted within {D:six months}}.

3. Duration
3.1 The duties in this Agreement last for {D:three years} from the effective date.
3.2 Kelp Trust {R@Kelp Trust:is entitled to seek an injunction if Orbit breaches clause 1}.`},
];
if (typeof module !== 'undefined') module.exports = SAMPLES;
