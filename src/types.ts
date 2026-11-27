export type UserRole = 'citizen' | 'employee';

export const TAMIL_NADU_DISTRICTS = [
  'Ariyalur',
  'Chengalpattu',
  'Chennai',
  'Coimbatore',
  'Cuddalore',
  'Dharmapuri',
  'Dindigul',
  'Erode',
  'Kallakurichi',
  'Kanchipuram',
  'Kanyakumari',
  'Karur',
  'Krishnagiri',
  'Madurai',
  'Mayiladuthurai',
  'Nagapattinam',
  'Namakkal',
  'Nilgiris',
  'Perambalur',
  'Pudukkottai',
  'Ramanathapuram',
  'Ranipet',
  'Salem',
  'Sivaganga',
  'Tenkasi',
  'Thanjavur',
  'Theni',
  'Thoothukudi',
  'Tiruchirappalli',
  'Tirunelveli',
  'Tirupattur',
  'Tiruppur',
  'Tiruvallur',
  'Tiruvannamalai',
  'Tiruvarur',
  'Vellore',
  'Villupuram',
  'Virudhunagar',
] as const;

export type TamilNaduDistrict = (typeof TAMIL_NADU_DISTRICTS)[number];
export type CityWard = TamilNaduDistrict;
export const CITY_WARDS = TAMIL_NADU_DISTRICTS;

export interface DistrictGeoPoint {
  name: TamilNaduDistrict;
  lat: number;
  lon: number;
  x: number;
  y: number;
  majorHub?: boolean;
}

// Geographic projection onto 0..100 x 0..125 SVG viewBox
const LON_MIN = 76.1;
const LON_SPAN = 4.5;
const LAT_MAX = 13.7;
const LAT_SPAN = 5.8;

export function projectTnCoords(lat: number, lon: number): { x: number; y: number } {
  const x = Number((((lon - LON_MIN) / LON_SPAN) * 100).toFixed(2));
  const y = Number((((LAT_MAX - lat) / LAT_SPAN) * 125).toFixed(2));
  return { x, y };
}

const RAW_DISTRICT_COORDS: { name: TamilNaduDistrict; lat: number; lon: number; majorHub?: boolean }[] = [
  { name: 'Ariyalur', lat: 11.14, lon: 79.08 },
  { name: 'Chengalpattu', lat: 12.69, lon: 79.97 },
  { name: 'Chennai', lat: 13.08, lon: 80.27, majorHub: true },
  { name: 'Coimbatore', lat: 11.02, lon: 76.96, majorHub: true },
  { name: 'Cuddalore', lat: 11.75, lon: 79.77, majorHub: true },
  { name: 'Dharmapuri', lat: 12.13, lon: 78.16 },
  { name: 'Dindigul', lat: 10.37, lon: 77.98 },
  { name: 'Erode', lat: 11.34, lon: 77.72, majorHub: true },
  { name: 'Kallakurichi', lat: 11.74, lon: 78.96 },
  { name: 'Kanchipuram', lat: 12.83, lon: 79.7 },
  { name: 'Kanyakumari', lat: 8.18, lon: 77.45, majorHub: true },
  { name: 'Karur', lat: 10.96, lon: 78.08 },
  { name: 'Krishnagiri', lat: 12.52, lon: 78.21, majorHub: true },
  { name: 'Madurai', lat: 9.93, lon: 78.12, majorHub: true },
  { name: 'Mayiladuthurai', lat: 11.1, lon: 79.65 },
  { name: 'Nagapattinam', lat: 10.77, lon: 79.84 },
  { name: 'Namakkal', lat: 11.22, lon: 78.17 },
  { name: 'Nilgiris', lat: 11.41, lon: 76.7, majorHub: true },
  { name: 'Perambalur', lat: 11.23, lon: 78.88 },
  { name: 'Pudukkottai', lat: 10.38, lon: 78.82 },
  { name: 'Ramanathapuram', lat: 9.37, lon: 78.83, majorHub: true },
  { name: 'Ranipet', lat: 12.93, lon: 79.33 },
  { name: 'Salem', lat: 11.66, lon: 78.15, majorHub: true },
  { name: 'Sivaganga', lat: 9.85, lon: 78.48 },
  { name: 'Tenkasi', lat: 8.96, lon: 77.32 },
  { name: 'Thanjavur', lat: 10.79, lon: 79.14, majorHub: true },
  { name: 'Theni', lat: 10.01, lon: 77.48 },
  { name: 'Thoothukudi', lat: 8.76, lon: 78.13, majorHub: true },
  { name: 'Tiruchirappalli', lat: 10.79, lon: 78.7, majorHub: true },
  { name: 'Tirunelveli', lat: 8.71, lon: 77.76, majorHub: true },
  { name: 'Tirupattur', lat: 12.5, lon: 78.57 },
  { name: 'Tiruppur', lat: 11.11, lon: 77.34 },
  { name: 'Tiruvallur', lat: 13.14, lon: 79.91 },
  { name: 'Tiruvannamalai', lat: 12.23, lon: 79.07 },
  { name: 'Tiruvarur', lat: 10.77, lon: 79.64 },
  { name: 'Vellore', lat: 12.92, lon: 79.13, majorHub: true },
  { name: 'Villupuram', lat: 11.94, lon: 79.49 },
  { name: 'Virudhunagar', lat: 9.59, lon: 77.96 },
];

export const DISTRICT_GEO_POINTS: DistrictGeoPoint[] = RAW_DISTRICT_COORDS.map((d) => {
  const { x, y } = projectTnCoords(d.lat, d.lon);
  return { ...d, x, y };
});

export function getDistrictCoordinates(district: TamilNaduDistrict): { x: number; y: number } {
  const found = DISTRICT_GEO_POINTS.find((d) => d.name === district);
  return found ? { x: found.x, y: found.y } : { x: 58, y: 63 };
}

export function findNearestDistrict(x: number, y: number): TamilNaduDistrict {
  let best = DISTRICT_GEO_POINTS[0];
  let bestDist = Infinity;
  for (const d of DISTRICT_GEO_POINTS) {
    const dx = d.x - x;
    const dy = d.y - y;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best.name;
}

export interface DistrictAddressInfo {
  officeAddress: string;
  landmark: string;
  pincode: string;
}

export const DISTRICT_ADDRESSES: Record<TamilNaduDistrict, DistrictAddressInfo> = {
  Ariyalur: {
    officeAddress: 'Jayankondam - Trichy Main Rd, Collectorate Campus, Ariyalur, Tamil Nadu 621704',
    landmark: 'Kamarajar Tidal Park Rd, Ariyalur',
    pincode: '621704',
  },
  Chengalpattu: {
    officeAddress: 'GST Road, Collectorate Campus, Chengalpattu, Tamil Nadu 603001',
    landmark: 'Anna Salai near Old Bus Stand, Chengalpattu',
    pincode: '603001',
  },
  Chennai: {
    officeAddress: 'Singaravelar Maaligai, Rajaji Salai, George Town, Chennai, Tamil Nadu 600001',
    landmark: 'Anna Salai near Gemini Flyover, Chennai',
    pincode: '600001',
  },
  Coimbatore: {
    officeAddress: 'State Bank Road, Collectorate Campus, Gopalapuram, Coimbatore, Tamil Nadu 641018',
    landmark: 'Avinashi Road near Gandhipuram Flyover, Coimbatore',
    pincode: '641018',
  },
  Cuddalore: {
    officeAddress: 'Beach Road, Collectorate Campus, Manjakuppam, Cuddalore, Tamil Nadu 607001',
    landmark: 'Bharathi Road near Town Hall, Cuddalore',
    pincode: '607001',
  },
  Dharmapuri: {
    officeAddress: 'Salem Main Road, Collectorate Campus, Dharmapuri, Tamil Nadu 636705',
    landmark: 'Nethaji Bypass Road, Dharmapuri',
    pincode: '636705',
  },
  Dindigul: {
    officeAddress: 'Velu Nachiyar Valagam, Collectorate Complex, Dindigul, Tamil Nadu 624004',
    landmark: 'Palani Road near Bus Stand, Dindigul',
    pincode: '624004',
  },
  Erode: {
    officeAddress: 'Perundurai Road, Collectorate Campus, Erode, Tamil Nadu 638011',
    landmark: 'Mettur Road near Brough Road Junction, Erode',
    pincode: '638011',
  },
  Kallakurichi: {
    officeAddress: 'Salem Main Road, Collectorate Campus, Kallakurichi, Tamil Nadu 606202',
    landmark: 'Durugam Road near Four Road Junction, Kallakurichi',
    pincode: '606202',
  },
  Kanchipuram: {
    officeAddress: 'Vandavasi Road, Collectorate Campus, Kanchipuram, Tamil Nadu 631501',
    landmark: 'Gandhi Road near Theradi, Kanchipuram',
    pincode: '631501',
  },
  Kanyakumari: {
    officeAddress: 'Collectorate Campus, Nagercoil, Kanyakumari, Tamil Nadu 629001',
    landmark: 'MS Road near Vadasery, Nagercoil, Kanyakumari',
    pincode: '629001',
  },
  Karur: {
    officeAddress: 'Thanthonimalai, Collectorate Campus, Karur, Tamil Nadu 639007',
    landmark: 'Kovai Road near Light House Corner, Karur',
    pincode: '639007',
  },
  Krishnagiri: {
    officeAddress: 'Rayakottai Road, Collectorate Campus, Krishnagiri, Tamil Nadu 635115',
    landmark: 'Chennai-Bengaluru Bypass near Roundana, Krishnagiri',
    pincode: '635115',
  },
  Madurai: {
    officeAddress: 'Alagar Kovil Main Road, Collectorate Campus, Madurai, Tamil Nadu 625020',
    landmark: 'KK Nagar 80 Feet Road near Mattuthavani, Madurai',
    pincode: '625020',
  },
  Mayiladuthurai: {
    officeAddress: 'Pattamangala Street, Collectorate Area, Mayiladuthurai, Tamil Nadu 609001',
    landmark: 'Kaveri Nagar Main Rd, Mayiladuthurai',
    pincode: '609001',
  },
  Nagapattinam: {
    officeAddress: 'Public Office Road, Velipalayam, Nagapattinam, Tamil Nadu 611001',
    landmark: 'Neela South Street near Railway Station, Nagapattinam',
    pincode: '611001',
  },
  Namakkal: {
    officeAddress: 'Tiruchengode Road, Collectorate Campus, Namakkal, Tamil Nadu 637003',
    landmark: 'Salem Road near Park Road Junction, Namakkal',
    pincode: '637003',
  },
  Nilgiris: {
    officeAddress: 'Fingerpost, Collectorate Campus, Udhagamandalam (Ooty), Nilgiris, Tamil Nadu 643001',
    landmark: 'Charing Cross Commercial Road, Udhagamandalam, Nilgiris',
    pincode: '643001',
  },
  Perambalur: {
    officeAddress: 'Thuraimangalam, Collectorate Campus, Perambalur, Tamil Nadu 621212',
    landmark: 'Trichy Main Road near New Bus Stand, Perambalur',
    pincode: '621212',
  },
  Pudukkottai: {
    officeAddress: 'Madurai Road, Collectorate Campus, Pudukkottai, Tamil Nadu 622005',
    landmark: 'East Main Street near Old Palace, Pudukkottai',
    pincode: '622005',
  },
  Ramanathapuram: {
    officeAddress: 'Madurai - Rameswaram NH, Sethupathi Nagar, Ramanathapuram, Tamil Nadu 623503',
    landmark: 'Salai Street near Aranmanai, Ramanathapuram',
    pincode: '623503',
  },
  Ranipet: {
    officeAddress: 'Kellys Road, Collectorate Campus, Ranipet, Tamil Nadu 632401',
    landmark: 'Arcot Road near Muthukadai Junction, Ranipet',
    pincode: '632401',
  },
  Salem: {
    officeAddress: 'Fort Main Road, Collectorate Campus, Salem, Tamil Nadu 636001',
    landmark: 'Omalur Main Road near Five Roads, Salem',
    pincode: '636001',
  },
  Sivaganga: {
    officeAddress: 'Maruthupandiar Nagar, Collectorate Campus, Sivaganga, Tamil Nadu 630562',
    landmark: 'Nehru Bazaar Main Road, Sivaganga',
    pincode: '630562',
  },
  Tenkasi: {
    officeAddress: 'Tirunelveli - Shencottai Rd, Collectorate Campus, Tenkasi, Tamil Nadu 627811',
    landmark: 'Swamy Sannathi Street near New Bus Stand, Tenkasi',
    pincode: '627811',
  },
  Thanjavur: {
    officeAddress: 'Trichy - Thanjavur NH, Pillayarpatti, Thanjavur, Tamil Nadu 613010',
    landmark: 'Medical College Road near Big Temple, Thanjavur',
    pincode: '613010',
  },
  Theni: {
    officeAddress: 'Madurai - Cumbum NH, Collectorate Campus, Theni, Tamil Nadu 625531',
    landmark: 'Periyakulam Road near Nehruji Statue, Theni',
    pincode: '625531',
  },
  Thoothukudi: {
    officeAddress: 'Korampallam, Collectorate Campus, Thoothukudi, Tamil Nadu 628101',
    landmark: 'Palayamkottai Road near VVD Signal, Thoothukudi',
    pincode: '628101',
  },
  Tiruchirappalli: {
    officeAddress: 'Raja Colony, Cantonment, Tiruchirappalli, Tamil Nadu 620001',
    landmark: 'Salai Road near Thillai Nagar, Tiruchirappalli',
    pincode: '620001',
  },
  Tirunelveli: {
    officeAddress: 'Kokkirakulam, Collectorate Campus, Tirunelveli, Tamil Nadu 627009',
    landmark: 'Trivandrum Road near Palayamkottai Market, Tirunelveli',
    pincode: '627009',
  },
  Tirupattur: {
    officeAddress: 'Tirupattur - Vaniyambadi Rd, Collectorate Campus, Tirupattur, Tamil Nadu 635601',
    landmark: 'Krishnagiri Main Road near Bus Stand, Tirupattur',
    pincode: '635601',
  },
  Tiruppur: {
    officeAddress: 'Palladam Road, Karuppa Gaundanpalayam, Tiruppur, Tamil Nadu 641604',
    landmark: 'Avinashi Road near Kumaran Memorial, Tiruppur',
    pincode: '641604',
  },
  Tiruvallur: {
    officeAddress: 'Tiruttani High Road, Collectorate Campus, Tiruvallur, Tamil Nadu 602001',
    landmark: 'JN Road near Oil Mill Junction, Tiruvallur',
    pincode: '602001',
  },
  Tiruvannamalai: {
    officeAddress: 'Vengikkal, Collectorate Campus, Tiruvannamalai, Tamil Nadu 606604',
    landmark: 'Polur Road near Girivalam Path, Tiruvannamalai',
    pincode: '606604',
  },
  Tiruvarur: {
    officeAddress: 'Vilamal, Collectorate Campus, Tiruvarur, Tamil Nadu 610004',
    landmark: 'Thanjavur Main Road near Kamalalayam, Tiruvarur',
    pincode: '610004',
  },
  Vellore: {
    officeAddress: 'Sathuvachari, Collectorate Campus, Vellore, Tamil Nadu 632009',
    landmark: 'Katpadi Main Road near CMC Junction, Vellore',
    pincode: '632009',
  },
  Villupuram: {
    officeAddress: 'Trichy Trunk Road, Collectorate Campus, Villupuram, Tamil Nadu 605602',
    landmark: 'Nehruji Road near Signal Post, Villupuram',
    pincode: '605602',
  },
  Virudhunagar: {
    officeAddress: 'Madurai Road, Collectorate Campus, Virudhunagar, Tamil Nadu 626002',
    landmark: 'Katcheri Road near Old Bus Stand, Virudhunagar',
    pincode: '626002',
  },
};

export function getDistrictAddress(district: TamilNaduDistrict): string {
  return DISTRICT_ADDRESSES[district]?.officeAddress ?? `${district}, Tamil Nadu`;
}

export function getDistrictLandmark(district: TamilNaduDistrict): string {
  return DISTRICT_ADDRESSES[district]?.landmark ?? `Main Road, ${district}`;
}

export const TAMIL_NADU_SUB_DISTRICTS: Record<TamilNaduDistrict, readonly string[]> = {
  Ariyalur: ['Ariyalur', 'Udayarpalayam', 'Sendurai', 'Andimadam'],
  Chengalpattu: [
    'Chengalpattu',
    'Tambaram',
    'Pallavaram',
    'Vandalur',
    'Thiruporur',
    'Tirukalukundram',
    'Maduranthakam',
    'Cheyyur',
  ],
  Chennai: [
    'Egmore',
    'Mylapore',
    'Guindy',
    'Adyar',
    'Velachery',
    'Ambattur',
    'Anna Nagar',
    'Tondiarpet',
    'Sholinganallur',
    'Alandur',
    'Madhavaram',
    'Perambur',
    'Mambalam',
    'Aminjikarai',
    'Purasawalkam',
    'Tiruvottiyur',
  ],
  Coimbatore: [
    'Coimbatore North',
    'Coimbatore South',
    'Pollachi',
    'Mettupalayam',
    'Sulur',
    'Perur',
    'Madukkarai',
    'Kinathukadavu',
    'Annur',
    'Valparai',
    'Anaimalai',
  ],
  Cuddalore: [
    'Cuddalore',
    'Chidambaram',
    'Vriddhachalam',
    'Panruti',
    'Kurinjipadi',
    'Bhuvanagiri',
    'Kattumannarkoil',
    'Tittakudi',
    'Veppur',
    'Srimushnam',
  ],
  Dharmapuri: [
    'Dharmapuri',
    'Harur',
    'Pappireddipatti',
    'Pennagaram',
    'Palacode',
    'Karimangalam',
    'Nallampalli',
  ],
  Dindigul: [
    'Dindigul East',
    'Dindigul West',
    'Palani',
    'Oddanchatram',
    'Nilakottai',
    'Natham',
    'Kodaikanal',
    'Vedasandur',
    'Athoor',
    'Gujiliamparai',
  ],
  Erode: [
    'Erode',
    'Perundurai',
    'Gobichettipalayam',
    'Sathyamangalam',
    'Bhavani',
    'Anthiyur',
    'Kodumudi',
    'Modakkurichi',
    'Nambiyur',
    'Thalavadi',
  ],
  Kallakurichi: [
    'Kallakurichi',
    'Sankarapuram',
    'Tirukoilur',
    'Ulundurpet',
    'Chinnasalem',
    'Kalvarayan Hills',
    'Vanapuram',
  ],
  Kanchipuram: ['Kanchipuram', 'Sriperumbudur', 'Walajabad', 'Uthiramerur', 'Kundrathur'],
  Kanyakumari: [
    'Agastheeswaram (Nagercoil)',
    'Kalkulam',
    'Vilavancode',
    'Thovalai',
    'Killiyoor',
    'Thiruvattar',
  ],
  Karur: [
    'Karur',
    'Kulithalai',
    'Aravakurichi',
    'Krishnarayapuram',
    'Manmangalam',
    'Kadavur',
    'Pugalur',
  ],
  Krishnagiri: [
    'Krishnagiri',
    'Hosur',
    'Denkanikottai',
    'Pochampalli',
    'Uthangarai',
    'Bargur',
    'Shoolagiri',
    'Anchetty',
  ],
  Madurai: [
    'Madurai North',
    'Madurai South',
    'Madurai East',
    'Madurai West',
    'Melur',
    'Thirumangalam',
    'Usilampatti',
    'Vadipatti',
    'Peraiyur',
    'Thirupparankundram',
    'Kalligudi',
  ],
  Mayiladuthurai: ['Mayiladuthurai', 'Sirkazhi', 'Kuthalam', 'Tharangambadi'],
  Nagapattinam: ['Nagapattinam', 'Kilvelur', 'Thirukkuvalai', 'Vedaranyam'],
  Namakkal: [
    'Namakkal',
    'Tiruchengode',
    'Rasipuram',
    'Paramathi Velur',
    'Kolli Hills',
    'Sendamangalam',
    'Kumarapalayam',
    'Mohanur',
  ],
  Nilgiris: ['Udhagamandalam (Ooty)', 'Coonoor', 'Kotagiri', 'Gudalur', 'Pandalur', 'Kundah'],
  Perambalur: ['Perambalur', 'Kunnam', 'Veppanthattai', 'Alathur'],
  Pudukkottai: [
    'Pudukkottai',
    'Aranthangi',
    'Alangudi',
    'Thirumayam',
    'Kulathur',
    'Gandarvakottai',
    'Illuppur',
    'Karambakkudi',
    'Avudaiyarkoil',
    'Manamelkudi',
    'Ponnamaravathi',
    'Viralimalai',
  ],
  Ramanathapuram: [
    'Ramanathapuram',
    'Paramakudi',
    'Rameswaram',
    'Mudukulathur',
    'Kadaladi',
    'Kamuthi',
    'Kilakarai',
    'Thiruvadanai',
    'R.S. Mangalam',
  ],
  Ranipet: ['Walajah', 'Arakkonam', 'Arcot', 'Nemili', 'Sholinghur', 'Kalavai'],
  Salem: [
    'Salem',
    'Salem South',
    'Salem West',
    'Attur',
    'Mettur',
    'Omalur',
    'Sankari',
    'Edappadi',
    'Gangavalli',
    'Vazhapadi',
    'Yercaud',
    'Kadayampatti',
    'Pethanaickenpalayam',
    'Thalaivasal',
  ],
  Sivaganga: [
    'Sivaganga',
    'Karaikudi',
    'Devakottai',
    'Manamadurai',
    'Thirupuvanam',
    'Ilayangudi',
    'Tiruppattur',
    'Kalayarkoil',
    'Singampunari',
  ],
  Tenkasi: [
    'Tenkasi',
    'Sankarankovil',
    'Shencottai',
    'Kadayanallur',
    'Sivagiri',
    'Alangulam',
    'Veerakeralampudur',
    'Thiruvengadam',
  ],
  Thanjavur: [
    'Thanjavur',
    'Kumbakonam',
    'Pattukkottai',
    'Papanasam',
    'Orathanadu',
    'Thiruvaiyaru',
    'Budalur',
    'Peravurani',
    'Thiruvidaimarudur',
  ],
  Theni: ['Theni', 'Periyakulam', 'Bodinayakanur', 'Uthamapalayam', 'Andipatti'],
  Thoothukudi: [
    'Thoothukudi',
    'Kovilpatti',
    'Tiruchendur',
    'Srivaikuntam',
    'Ottapidaram',
    'Vilathikulam',
    'Ettayapuram',
    'Sathankulam',
    'Kayathar',
    'Eral',
  ],
  Tiruchirappalli: [
    'Tiruchirappalli East',
    'Tiruchirappalli West',
    'Srirangam',
    'Lalgudi',
    'Manapparai',
    'Musiri',
    'Thuraiyur',
    'Thiruverumbur',
    'Manachanallur',
    'Thottiyam',
    'Marungapuri',
  ],
  Tirunelveli: [
    'Tirunelveli',
    'Palayamkottai',
    'Ambasamudram',
    'Cheranmahadevi',
    'Nanguneri',
    'Radhapuram',
    'Tisayanvilai',
    'Manur',
  ],
  Tirupattur: ['Tirupattur', 'Vaniyambadi', 'Ambur', 'Natrampalli'],
  Tiruppur: [
    'Tiruppur North',
    'Tiruppur South',
    'Avinashi',
    'Palladam',
    'Dharapuram',
    'Kangeyam',
    'Udumalaipettai',
    'Madathukulam',
    'Uthukuli',
  ],
  Tiruvallur: [
    'Tiruvallur',
    'Avadi',
    'Poonamallee',
    'Ponneri',
    'Gummidipoondi',
    'Tiruttani',
    'Pallipattu',
    'Uthukkottai',
    'R.K. Pet',
  ],
  Tiruvannamalai: [
    'Tiruvannamalai',
    'Arani',
    'Cheyyar',
    'Polur',
    'Chengam',
    'Vandavasi',
    'Kalasapakkam',
    'Thandrampet',
    'Kilpennathur',
    'Chetpet',
    'Jamunamarathoor',
    'Vembakkam',
  ],
  Tiruvarur: [
    'Tiruvarur',
    'Mannargudi',
    'Nannilam',
    'Thiruthuraipoondi',
    'Needamangalam',
    'Kudavasal',
    'Valangaiman',
    'Koothanallur',
    'Muthupettai',
  ],
  Vellore: ['Vellore', 'Katpadi', 'Gudiyatham', 'Anaicut', 'K.V. Kuppam', 'Pernambut'],
  Villupuram: [
    'Villupuram',
    'Tindivanam',
    'Gingee',
    'Vikravandi',
    'Vanur',
    'Marakkanam',
    'Kandachipuram',
    'Melmalaiyanur',
    'Thiruvennainallur',
  ],
  Virudhunagar: [
    'Virudhunagar',
    'Sivakasi',
    'Rajapalayam',
    'Srivilliputhur',
    'Aruppukkottai',
    'Sattur',
    'Tiruchuli',
    'Kariapatti',
    'Vembakottai',
    'Watrap',
  ],
};

export function getSubDistricts(district: TamilNaduDistrict): readonly string[] {
  return TAMIL_NADU_SUB_DISTRICTS[district] ?? [district];
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  ward?: CityWard;
  subDistrict?: string;
  department?: MunicipalDepartment;
  createdAt: string;
}

export type IssueStatus = 'Open' | 'In Progress' | 'Resolved';

export type IssuePriority = 'Routine' | 'Elevated' | 'Safety Hazard';

export type IssueCategory =
  | 'Roads & Potholes'
  | 'Streetlights'
  | 'Storm Drains'
  | 'Parks & Trees'
  | 'Sanitation'
  | 'Sidewalks & Signage';

export type MunicipalDepartment =
  | 'Public Works - Paving'
  | 'Electrical Grid'
  | 'Stormwater & Sewers'
  | 'Parks & Forestry'
  | 'Sanitation Dept'
  | 'Traffic & Signage'
  | 'Unassigned';

export interface TimelineEntry {
  id: string;
  timestamp: string;
  label: string;
  actor: string;
  note?: string;
  statusSnapshot: IssueStatus;
}

export interface IssueComment {
  id: string;
  authorName: string;
  authorRole: 'Resident' | 'Municipal Crew';
  body: string;
  createdAt: string;
}

export interface PublicIssue {
  id: string;
  trackingId: string;
  title: string;
  description: string;
  category: IssueCategory;
  ward: CityWard;
  subDistrict?: string;
  address: string;
  coordinates: {
    x: number;
    y: number;
  };
  status: IssueStatus;
  priority: IssuePriority;
  assignedDepartment: MunicipalDepartment;
  photoUrl: string | null;
  reporterName: string;
  upvotes: number;
  hasUpvoted?: boolean;
  comments: IssueComment[];
  timeline: TimelineEntry[];
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface CreateIssuePayload {
  title: string;
  description: string;
  category: IssueCategory;
  ward: CityWard;
  subDistrict?: string;
  address: string;
  coordinates: { x: number; y: number };
  priority: IssuePriority;
  photoUrl: string | null;
}

export const ISSUE_CATEGORIES: IssueCategory[] = [
  'Roads & Potholes',
  'Streetlights',
  'Storm Drains',
  'Parks & Trees',
  'Sanitation',
  'Sidewalks & Signage',
];

export const MUNICIPAL_DEPARTMENTS: MunicipalDepartment[] = [
  'Unassigned',
  'Public Works - Paving',
  'Electrical Grid',
  'Stormwater & Sewers',
  'Parks & Forestry',
  'Sanitation Dept',
  'Traffic & Signage',
];

export const ASSIGNABLE_DEPARTMENTS: MunicipalDepartment[] = [
  'Public Works - Paving',
  'Electrical Grid',
  'Stormwater & Sewers',
  'Parks & Forestry',
  'Sanitation Dept',
  'Traffic & Signage',
];

export const CATEGORY_DEFAULT_DEPT: Record<IssueCategory, MunicipalDepartment> = {
  'Roads & Potholes': 'Public Works - Paving',
  Streetlights: 'Electrical Grid',
  'Storm Drains': 'Stormwater & Sewers',
  'Parks & Trees': 'Parks & Forestry',
  Sanitation: 'Sanitation Dept',
  'Sidewalks & Signage': 'Traffic & Signage',
};
