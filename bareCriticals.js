const _VERSION = "0.6.9";
const _VERBOSE = true;
const _DEBUG = true;
const _HEAD = `Macro.bareCriticals(${_VERSION})`;
/**
*	Changes chat output for a critical attack by removing all formula data that
* 	is not strictly a Die (or Dice) roll(s).  Does not currently include extras
*	from the "Roll Bonuses" module or anything other than default system.
*/
	const ATTR_CHAT_ATK = "chatAttacks";
	const ATTR_CRT_DMG = "critDamage";
	const ATTR_CRT_HLF = "critDamage.half";
	const ATTR_CRT_TOT = "critDamage.total";
	const ATTR_DATA = "data";
	const ATTR_DMG_TOT = "damage.total";
	const ATTR_EVAL = "_evaluated";
	const ATTR_EXPR = "expression";
	const ATTR_FLVR = "flavor";
	const ATTR_FRML = "_formula";
	const ATTR_OPTS = "options";
	const ATTR_OPT_DTP = "options.damageType";
	const ATTR_OPT_TYP = "options.type";
	const ATTR_ROLL_TOT = "_total";
	const ATTR_ROLLS = "rolls";
	const ATTR_SMP_FRM = "simplifiedFormula";
	const ATTR_SMPL = "simplify";
	const ATTR_TOT = "total";
	const ATTR_TRMS = "terms";
	const ATTR_TRMZ = "terms.0";
	const ATTR_TRMZ_EVAL = "terms.0._evaluated";
	const ATTR_TRMZ_TOT = "terms.0.total";
	const ATTR_TRMZ_RSLT = "terms.0.results.0.result";
	const ATTR_TRMZ_NMBR = "terms.0._number";
	const ATTR_TRMZ_EXP = "terms.0.expression";
	const ATTR_TRMZ_SMP = "terms.0.simplify";
	const ATTR_TRMZ_FLV = "terms.0.options.flavor";
	const ATTR_TRMZ_CLS = "terms.0.constructor.name";

//	const RGX_SZRL = /(sizeRoll\(([^)]+)\)(?:\[([^\]]+)\])?)/i;
//	const RGX_ROLL = /\b(?:\d+d\d+|\d+)/i	// \[Roll\]/i;

	let expr, fltrd, frml, flvr, rolls, rslt, num, sum, type;
	let normRoll = Number(), critRoll = Number(), critOther = Number();
	let indices = Array();
	let chkSZRL = Boolean();
	let srcs = await foundry.utils.getProperty(shared, ATTR_CHAT_ATK);
	result = Array();

	//  Capture the game version
	const version = parseInt(game.system.version);
	
	for (let s of srcs) {
		num = await foundry.utils.getProperty(s, ATTR_DMG_TOT) || 0;
		if (num) normRoll += num;
		rolls = s[ATTR_CRT_DMG][ATTR_ROLLS];
		if (!rolls.length) continue;
		for (let i = 0; i < rolls.length; i++) {
			fltrd = String();
			let rolled = 0, length = 0, r = rolls[i], cls = String();
			type = foundry.utils.getProperty(r, ATTR_OPT_TYP);

			if (type === "crit") {
			//	A "crit" line specifically, keep as is
				let total = foundry.utils.getProperty(r, ATTR_TRMZ_TOT) || 0;
				if (total) critOther += total;
				continue;

			} else {
			//	Match <rolls> formula to only include die expression
				flvr = foundry.utils.getProperty(r, ATTR_TRMZ_FLV) || "Roll";
				switch(foundry.utils.getProperty(r, ATTR_TRMZ_CLS)) {
					case "ParentheticalTerm":
					//	i.e.'(2 + 2 * floor((10 - 4) / 4))'
						fltrd = foundry.utils.getProperty(r, ATTR_SMP_FRM);
						break;
					case "NumericTerm":
					//
						fltrd = foundry.utils.getProperty(r, ATTR_TRMZ_EXP);
						break;
					case "Die":
					//	a simple die expression
						fltrd = foundry.utils.getProperty(r, ATTR_TRMZ_EXP);
						break;
					case "FunctionTerm":
					//	i.e. sizeRoll(1, 4, 4)
						fltrd = foundry.utils.getProperty(r, ATTR_TRMZ_SMP);
						break;
					default:
					//	fltrd = ""
				}
						
				if (!fltrd.includes("d")) {
				//	This is not a "dice" expression, clear it
					fltrd = String();
				}
			}
			
			if (fltrd === "") {
			//	No damage is present, remove from output
				await delete rolls[i];
				continue;
			}

			const tot = foundry.utils.getProperty(r, ATTR_TRMZ_TOT) || 0;
			if (tot) critRoll += tot;

			if (foundry.utils.getProperty(r, ATTR_TRMZ_CLS) === "FunctionTerm") {
			//	If terms[0] is class [FunctionTerm] i.e. sizeRoll(), then convert
			//	it to class [Die]
				let [nmbr, faces] = fltrd.split("d");
				const nDie = getNewDie(flvr, nmbr, faces, tot);
				if (nDie) await foundry.utils.setProperty(r, ATTR_TRMZ, nDie);
			}
			await foundry.utils.setProperty(r, ATTR_ROLL_TOT, tot);
			await foundry.utils.setProperty(r, ATTR_FRML, `${fltrd}[${flvr}]`);
			for (let n = r[ATTR_TRMS].length; n !== 1; n--) {
			//	remove all <terms> not class [Die]
				await r[ATTR_TRMS].pop();
			}
		}

if (_DEBUG) debugger

		await fixRolls(rolls);
		sum = normRoll + critRoll + critOther;
		rslt = await foundry.utils.setProperty(s, ATTR_CRT_TOT, sum);
		if (_VERBOSE) console.log("Fixed and Updated:", rolls);
	}
return

/**
*	Take the rolls data and sort it so that any empty entries are pushed to 
*	the end of the array.  Then walk the array backwards and push out those
*	entries.
*	@param    {array}  r - rolls() array
*	@returns  void.
*/
function fixRolls(r) {
	r.sort();
	for (let n = r.length - 1; n >= 0; n--) {
		if (foundry.utils.isEmpty(r[n])) {
			// delete it
			r.pop();
		}
	}
	return;
}

/**
*
*	@param	  {array}   rolls		An array of [DamageRoll] instances
*	@param	  {number}  idx 		Starting index
*	@returns  {array}   			evaluated rolls of like dice
*/
function collectLikeRolls(rolls, idx) {
	let result = Array();
	let frml = String();
	if (!foundry.utils.isEmpty(rolls)) {
	//	process the [DamageRoll]
		if (typeof w !== "undefined") {
		//	use the working array
			result = w;
		}
		
		//	get the current index formula
		frml = rolls[idx][ATTR_FRML];
		
		if (typeof formula === "undefined" || formula === frml) {
		//	first entry into array, without a target formula OR
		//	current formula matches target formula
			result.push(frml);
		}
		
		let rslt = Array();
		
		while (idx < rolls.length - 1) {
		//	more records to check	
			idx++;
			if (rolls[idx][ATTR_FRML] === frml) result.push(frml);
		} 
//		if (_DEBUG) debugger;
	}
	return result;
}

/**
*	Destructive function that populates two global variable arrays, <indicies>
* 	and <fltrd> with data matching the provided target.
*	@param    {object}  c - an instance of [DamageRoll]
*	@param    {number}	i - the current record index
*	@param    {string}  t - target "formula" to match
*	@returns  void
*/
function getMatchingIndices(c, i, t) {
	if (c[ATTR_FRML] === t) {
		indices.push(i);
		fltrd.push(c);
	}
	return;
}

function getPropertySum(a, attr) {
	let getPropertySum = Number();
	for (const me of a) {
		sum += foundry.utils.getProperty(me, attr);
	}
	//	Consider using .reduce()
	return getPropertySum;
}

function getDamageRollData(r) {
	//	Grab the needed data from the current <roll>
	if (_DEBUG) debugger
	return {
		formula: pf1.utils.formula.simplify(foundry.utils.getProperty(r, ATTR_FRML)),
		options: foundry.utils.getProperty(r, ATTR_OPTS),
		data: foundry.utils.getProperty(r, ATTR_DATA)
	}
}

/**
*	Creates a new class [Die] instance
*	@param		{string}	flavor		Descriptive type of "roll"
*	@param		{number}	number		Number of dice rolled
*	@param		{number}	faces 		Size of dice rolled
*	@param  	{number}	total		Sum total of all similar dice rolled
*	@returns  	{object}  				A new [Die] instance
*/
function getNewDie(flavor, number, faces, total) {
	if (_DEBUG) debugger
	if (!faces) return null;
	const diceNumber = parseInt(number), diceSize = parseInt(faces);
	let result = {
		minValue: diceNumber,
		options: {
			flavor: flavor
		}, 
		number: diceNumber, 
		faces: diceSize, 
		results: [{ 
			result: total, 
			active: true 
		}], 
		_evaluated: true
//		maxResult: (diceNumber * diceSize),
//		minresult: diceNumber
	};
	//	Create [Die] and override
	let nDie = Object();
	if (parseInt(game.system.version) < 12) {
	//	PF1e v11.11 (on FVTT v13)
		nDie = new Die(result);
	} else {
	//	PF1e v12+ (on FVTT v14)
		nDie = new foundry.dice.terms.Die(result);
	}
	return nDie;
}