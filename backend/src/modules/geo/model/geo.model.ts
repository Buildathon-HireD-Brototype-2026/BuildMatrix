export interface PostalPincodeCacheEntity {
  pincode: string;
  state: string;
  district: string;
  localities: any;
  source: string;
  created_at?: Date;
  updated_at?: Date;
}

export interface OfflinePinPrefix {
  state: string;
  district: string;
}

/**
 * Built-in administrative prefix fallback dataset
 * Used if external postal API is unreachable or times out
 */
export const OFFLINE_PIN_PREFIX_MAP: Record<string, OfflinePinPrefix> = {
  // Kerala
  '682': { state: 'Kerala', district: 'Ernakulam (Kochi)' },
  '683': { state: 'Kerala', district: 'Ernakulam (Kochi)' },
  '684': { state: 'Kerala', district: 'Ernakulam (Kochi)' },
  '685': { state: 'Kerala', district: 'Idukki' },
  '686': { state: 'Kerala', district: 'Kottayam' },
  '688': { state: 'Kerala', district: 'Alappuzha' },
  '689': { state: 'Kerala', district: 'Pathanamthitta' },
  '680': { state: 'Kerala', district: 'Thrissur' },
  '690': { state: 'Kerala', district: 'Alappuzha' },
  '691': { state: 'Kerala', district: 'Kollam' },
  '695': { state: 'Kerala', district: 'Thiruvananthapuram' },
  '670': { state: 'Kerala', district: 'Kannur' },
  '671': { state: 'Kerala', district: 'Kasaragod' },
  '673': { state: 'Kerala', district: 'Kozhikode (Calicut)' },
  '676': { state: 'Kerala', district: 'Malappuram' },
  '678': { state: 'Kerala', district: 'Palakkad' },
  '679': { state: 'Kerala', district: 'Palakkad' },

  // Tamil Nadu
  '600': { state: 'Tamil Nadu', district: 'Chennai' },
  '601': { state: 'Tamil Nadu', district: 'Tiruvallur' },
  '602': { state: 'Tamil Nadu', district: 'Kanchipuram' },
  '603': { state: 'Tamil Nadu', district: 'Chengalpattu' },
  '605': { state: 'Tamil Nadu', district: 'Viluppuram' },
  '620': { state: 'Tamil Nadu', district: 'Tiruchirappalli' },
  '624': { state: 'Tamil Nadu', district: 'Dindigul' },
  '625': { state: 'Tamil Nadu', district: 'Madurai' },
  '627': { state: 'Tamil Nadu', district: 'Tirunelveli' },
  '628': { state: 'Tamil Nadu', district: 'Thoothukudi' },
  '629': { state: 'Tamil Nadu', district: 'Kanyakumari' },
  '632': { state: 'Tamil Nadu', district: 'Vellore' },
  '635': { state: 'Tamil Nadu', district: 'Krishnagiri' },
  '636': { state: 'Tamil Nadu', district: 'Salem' },
  '638': { state: 'Tamil Nadu', district: 'Erode' },
  '641': { state: 'Tamil Nadu', district: 'Coimbatore' },
  '642': { state: 'Tamil Nadu', district: 'Tiruppur' },
  '643': { state: 'Tamil Nadu', district: 'Nilgiris' },

  // Karnataka
  '560': { state: 'Karnataka', district: 'Bengaluru Urban' },
  '561': { state: 'Karnataka', district: 'Bengaluru Rural' },
  '562': { state: 'Karnataka', district: 'Ramanagara' },
  '563': { state: 'Karnataka', district: 'Kolar' },
  '570': { state: 'Karnataka', district: 'Mysuru' },
  '571': { state: 'Karnataka', district: 'Chamarajanagara' },
  '572': { state: 'Karnataka', district: 'Tumakuru' },
  '573': { state: 'Karnataka', district: 'Hassan' },
  '574': { state: 'Karnataka', district: 'Dakshina Kannada (Mangaluru)' },
  '575': { state: 'Karnataka', district: 'Dakshina Kannada (Mangaluru)' },
  '576': { state: 'Karnataka', district: 'Udupi' },
  '577': { state: 'Karnataka', district: 'Shivamogga' },
  '580': { state: 'Karnataka', district: 'Dharwad (Hubballi)' },
  '581': { state: 'Karnataka', district: 'Uttara Kannada' },
  '583': { state: 'Karnataka', district: 'Ballari' },
  '585': { state: 'Karnataka', district: 'Kalaburagi' },
  '586': { state: 'Karnataka', district: 'Vijayapura' },
  '590': { state: 'Karnataka', district: 'Belagavi' },

  // Maharashtra
  '400': { state: 'Maharashtra', district: 'Mumbai City' },
  '401': { state: 'Maharashtra', district: 'Thane' },
  '410': { state: 'Maharashtra', district: 'Pune' },
  '411': { state: 'Maharashtra', district: 'Pune' },
  '412': { state: 'Maharashtra', district: 'Pune' },
  '413': { state: 'Maharashtra', district: 'Solapur' },
  '414': { state: 'Maharashtra', district: 'Ahmednagar' },
  '415': { state: 'Maharashtra', district: 'Satara' },
  '416': { state: 'Maharashtra', district: 'Kolhapur' },
  '421': { state: 'Maharashtra', district: 'Thane' },
  '422': { state: 'Maharashtra', district: 'Nashik' },
  '424': { state: 'Maharashtra', district: 'Dhule' },
  '425': { state: 'Maharashtra', district: 'Jalgaon' },
  '431': { state: 'Maharashtra', district: 'Aurangabad (Chhatrapati Sambhaji Nagar)' },
  '440': { state: 'Maharashtra', district: 'Nagpur' },
  '444': { state: 'Maharashtra', district: 'Amravati' },

  // Delhi
  '110': { state: 'Delhi', district: 'New Delhi' },

  // Telangana
  '500': { state: 'Telangana', district: 'Hyderabad' },
  '501': { state: 'Telangana', district: 'Ranga Reddy' },
  '502': { state: 'Telangana', district: 'Sangareddy' },
  '503': { state: 'Telangana', district: 'Nizamabad' },
  '505': { state: 'Telangana', district: 'Karimnagar' },
  '506': { state: 'Telangana', district: 'Warangal' },
  '507': { state: 'Telangana', district: 'Khammam' },

  // Andhra Pradesh
  '515': { state: 'Andhra Pradesh', district: 'Ananthapuramu' },
  '516': { state: 'Andhra Pradesh', district: 'YSR Kadapa' },
  '517': { state: 'Andhra Pradesh', district: 'Tirupati' },
  '518': { state: 'Andhra Pradesh', district: 'Kurnool' },
  '520': { state: 'Andhra Pradesh', district: 'NTR (Vijayawada)' },
  '521': { state: 'Andhra Pradesh', district: 'Krishna' },
  '522': { state: 'Andhra Pradesh', district: 'Guntur' },
  '524': { state: 'Andhra Pradesh', district: 'Sri Potti Sriramulu Nellore' },
  '530': { state: 'Andhra Pradesh', district: 'Visakhapatnam' },
  '533': { state: 'Andhra Pradesh', district: 'Kakinada' },

  // Uttar Pradesh
  '201': { state: 'Uttar Pradesh', district: 'Ghaziabad' },
  '202': { state: 'Uttar Pradesh', district: 'Aligarh' },
  '203': { state: 'Uttar Pradesh', district: 'Bulandshahr' },
  '208': { state: 'Uttar Pradesh', district: 'Kanpur Nagar' },
  '209': { state: 'Uttar Pradesh', district: 'Kanpur Dehat' },
  '211': { state: 'Uttar Pradesh', district: 'Prayagraj' },
  '221': { state: 'Uttar Pradesh', district: 'Varanasi' },
  '226': { state: 'Uttar Pradesh', district: 'Lucknow' },
  '243': { state: 'Uttar Pradesh', district: 'Bareilly' },
  '244': { state: 'Uttar Pradesh', district: 'Moradabad' },
  '250': { state: 'Uttar Pradesh', district: 'Meerut' },
  '281': { state: 'Uttar Pradesh', district: 'Mathura' },
  '282': { state: 'Uttar Pradesh', district: 'Agra' },

  // West Bengal
  '700': { state: 'West Bengal', district: 'Kolkata' },
  '711': { state: 'West Bengal', district: 'Howrah' },
  '712': { state: 'West Bengal', district: 'Hooghly' },
  '713': { state: 'West Bengal', district: 'Paschim Bardhaman' },
  '734': { state: 'West Bengal', district: 'Darjeeling' },

  // Gujarat
  '380': { state: 'Gujarat', district: 'Ahmedabad' },
  '382': { state: 'Gujarat', district: 'Gandhinagar' },
  '390': { state: 'Gujarat', district: 'Vadodara' },
  '395': { state: 'Gujarat', district: 'Surat' },
  '360': { state: 'Gujarat', district: 'Rajkot' },

  // Rajasthan
  '302': { state: 'Rajasthan', district: 'Jaipur' },
  '305': { state: 'Rajasthan', district: 'Ajmer' },
  '313': { state: 'Rajasthan', district: 'Udaipur' },
  '324': { state: 'Rajasthan', district: 'Kota' },
  '342': { state: 'Rajasthan', district: 'Jodhpur' },

  // Haryana
  '122': { state: 'Haryana', district: 'Gurugram' },
  '121': { state: 'Haryana', district: 'Faridabad' },
  '131': { state: 'Haryana', district: 'Sonipat' },
  '132': { state: 'Haryana', district: 'Panipat' },
  '133': { state: 'Haryana', district: 'Ambala' },
  '134': { state: 'Haryana', district: 'Panchkula' },

  // Punjab & Chandigarh
  '141': { state: 'Punjab', district: 'Ludhiana' },
  '143': { state: 'Punjab', district: 'Amritsar' },
  '144': { state: 'Punjab', district: 'Jalandhar' },
  '147': { state: 'Punjab', district: 'Patiala' },
  '140': { state: 'Punjab', district: 'Mohali (SAS Nagar)' },
  '160': { state: 'Chandigarh', district: 'Chandigarh' },

  // Madhya Pradesh
  '452': { state: 'Madhya Pradesh', district: 'Indore' },
  '456': { state: 'Madhya Pradesh', district: 'Ujjain' },
  '462': { state: 'Madhya Pradesh', district: 'Bhopal' },
  '474': { state: 'Madhya Pradesh', district: 'Gwalior' },
  '482': { state: 'Madhya Pradesh', district: 'Jabalpur' },

  // Bihar
  '800': { state: 'Bihar', district: 'Patna' },
  '823': { state: 'Bihar', district: 'Gaya' },
  '842': { state: 'Bihar', district: 'Muzaffarpur' },
  '854': { state: 'Bihar', district: 'Purnia' },

  // Odisha
  '751': { state: 'Odisha', district: 'Khordha (Bhubaneswar)' },
  '753': { state: 'Odisha', district: 'Cuttack' },
  '769': { state: 'Odisha', district: 'Sundargarh (Rourkela)' },

  // Assam
  '781': { state: 'Assam', district: 'Kamrup Metropolitan (Guwahati)' },
  '786': { state: 'Assam', district: 'Dibrugarh' },

  // Goa
  '403': { state: 'Goa', district: 'North Goa' },

  // Jammu & Kashmir
  '190': { state: 'Jammu and Kashmir', district: 'Srinagar' },
  '180': { state: 'Jammu and Kashmir', district: 'Jammu' },

  // Uttarakhand
  '248': { state: 'Uttarakhand', district: 'Dehradun' },
  '249': { state: 'Uttarakhand', district: 'Haridwar' },

  // Jharkhand
  '834': { state: 'Jharkhand', district: 'Ranchi' },
  '831': { state: 'Jharkhand', district: 'East Singhbhum (Jamshedpur)' },
  '826': { state: 'Jharkhand', district: 'Dhanbad' },

  // Chhattisgarh
  '492': { state: 'Chhattisgarh', district: 'Raipur' },
  '490': { state: 'Chhattisgarh', district: 'Durg (Bhilai)' },

  // Himachal Pradesh
  '171': { state: 'Himachal Pradesh', district: 'Shimla' },
  '176': { state: 'Himachal Pradesh', district: 'Kangra (Dharamshala)' },
};

export const CIRCLE_FALLBACK: Record<string, OfflinePinPrefix> = {
  '1': { state: 'Delhi', district: 'Delhi' },
  '2': { state: 'Uttar Pradesh', district: 'Lucknow' },
  '3': { state: 'Rajasthan', district: 'Jaipur' },
  '4': { state: 'Maharashtra', district: 'Mumbai' },
  '5': { state: 'Andhra Pradesh', district: 'Amaravati' },
  '6': { state: 'Kerala', district: 'Ernakulam' },
  '7': { state: 'West Bengal', district: 'Kolkata' },
  '8': { state: 'Bihar', district: 'Patna' },
};
