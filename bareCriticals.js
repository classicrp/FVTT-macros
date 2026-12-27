const _VERSION = "0.5.4";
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
	let norm = Number(), crit = Number();
	let indices = Array();
	let chkSZRL = Boolean();
	let srcs = await foundry.utils.getProperty(shared, ATTR_CHAT_ATK);
	result = Array();

	//  Capture the game version
	const version = parseInt(game.system.version);

//	if (_DEBUG) debugger
	
	for (let s of srcs) {
		num = await foundry.utils.getProperty(s, ATTR_DMG_TOT) || 0;
		if (num) norm += num;
		rolls = s[ATTR_CRT_DMG][ATTR_ROLLS];
		if (!rolls.length) continue;
		for (let i = 0; i < rolls.length; i++) {
			fltrd = String();
			let rolled = 0, length = 0, r = rolls[i];
			type = foundry.utils.getProperty(r, ATTR_OPT_TYP);

			if (type === "crit") {
			//	A "crit" line specifically, keep as is
				fltrd = r[ATTR_FRML];
				let total = foundry.utils.getProperty(r, ATTR_TRMZ_TOT) || 0;
				if (total) crit += total;
				continue;

			} else {
			//	Match <rolls> formula to only include die expression
				flvr = foundry.utils.getProperty(r, ATTR_TRMZ_FLV) || "Roll";
				fltrd = foundry.utils.getProperty(r, ATTR_TRMZ_SMP) 
					|| foundry.utils.getProperty(r, ATTR_TRMZ_EXP);
			}
			
			if (fltrd === String()) {
			//	No damage is present, remove from output
				await delete rolls[i];
				continue;
			}

			const tot = foundry.utils.getProperty(r, ATTR_TRMZ_TOT) || 0;
			if (tot) crit += tot;

			if (foundry.utils.getProperty(r, ATTR_TRMZ_CLS) !== "Die") {
			//	See if terms[0] is not class [Die]
				let [nmbr, faces] = fltrd.split("d");
				const nDie = getNewDie(flvr, nmbr, faces, tot);
				await foundry.utils.setProperty(r, ATTR_TRMZ, nDie);
			}
			await foundry.utils.setProperty(r, ATTR_ROLL_TOT, tot);
			await foundry.utils.setProperty(r, ATTR_FRML, `${fltrd}[${flvr}]`);
			for (let n = r[ATTR_TRMS].length; n !== 1; n--) {
			//	remove all <terms> not class [Die]
				await r[ATTR_TRMS].pop();
			}
		}
		if (rolls.length > 1) {
		//	Combine to a single roll if same "die" types
			rslt = await collectLikeRolls(rolls , 0);

			if (rslt.length > 0) {
			//	Only do this section if multiple rolls exist
				let tmp = rolls[0].terms[0].expression;
				let [nmbr, faces] = tmp.split("d");
				nmbr = rslt.length;
				const nDie = getNewDie(flvr, nmbr, faces, crit);
				//	Update the first Roll's [Die] to be the combined dice
				await foundry.utils.setProperty(rolls[0], ATTR_TRMZ, nDie);
				//	Clear out the other matching rolls
				let idx = Array()
				for (let n = rolls.length - 1; n !== 0; n--) {
				//	keep track of "normal rolls" for removal
					if (rolls[n].type === "normal") {
						idx.push(n);
					}
				}
/*
				if (_VERBOSE) console.log("Before:", rolls);
				for (let n = 0; n < rolls.length; n++) { 
					if (foundry.utils.isEmpty(rolls[n])) continue;
					const drd = await getDamageRollData(rolls[n]);
					//	Make a new roll based on changes
					//	.DamageRoll(e, t, s) where e = formula, t = data, s = options
					let roll = await new pf1.dice.DamageRoll(
						drd.formula, 
						drd.data,
						drd.options
					).evaluate();
					if (_VERBOSE) console.log("New Roll:", roll);
					//	Update the whole roll
					rslt = await delete rolls[n];
					rslt = await rolls.push(roll);
				}
*/
			}
		}
		if (_VERBOSE) console.log("After:", rolls);
//		await fixRolls(rolls);
//		let critDmg = await getPropertySum(rolls, ATTR_TOT);
//		let dmgTot = foundry.utils.getProperty(s, ATTR_DMG_TOT);
		sum = norm + crit;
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
	for (let n = 0; n < r.length; n++) {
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
		if (_DEBUG) debugger;
//		if (rslt.length) result.concat(rslt);
	}
		
/*
	for (let i = 0; i < a.length; i++) {
	//	step through each one and compare to next ones
		if (foundry.utils.isEmpty(a[i])) continue;
		if (a[i][ATTR_FRML] === t) {
		//	current formula equals target
			collectLikeRolls.push(a[i][ATTR_FRML]);
		}

		formula
//		indices = [];
//		fltrd = [];
		rslt = getMatchingIndices(current, i, frml);
		let number = fltrd.length;
		if (fltrd && number !== 0) {
		//	We have multiples of current index
			let newFrml = "";
			if (frml.at(1) === "d") {
			//	Die expression
				newFrml = frml.replace(frml.at(0), number.toString());
				chkSZRL = false;
			} else if (frml.includes("sizeRoll")) {
			//	sizeRoll() expression
				newFrml = frml.replace(frml.at(9), number.toString());
				chkSZRL = true;
			}			
			//	Set combined <._formula> on first index
			rslt = foundry.utils.setProperty(current, ATTR_FRML, newFrml);
			//	Set new <._number> of dice on first index
			if (!chkSZRL) {
			// <
				rslt = foundry.utils.setProperty(current, ATTR_TRMZ_NMBR, number);
			}

			//	Set combined dice rolls <.result> on first index
			sum = getPropertySum(fltrd, ATTR_TRMZ_RSLT);
			rslt = foundry.utils.setProperty(current, ATTR_TRMZ_RSLT, sum);
			
			
			//	Set combined dice rolls <._total> on first index
			rslt = foundry.utils.setProperty(current, ATTR_TOT, sum);

			//	Set <.terms.0.options.expression> to new dice expression on first index
			let flv = foundry.utils.getProperty(current, ATTR_TRMZ_FLV);
			let exprs = newFrml.replace(`[${flv}]`, "");
			rslt = foundry.utils.setProperty(current, ATTR_TRMZ_EXP, exprs);
			

			//	Re-evaluate the current <roll>
			result.push(pf1.dice.DamageRoll
				.safeRoll({
					formula: newFrml,
					dataObject: current
				})
			);	//, rollData: current} ));
			
			collectLikeRolls.push(current.evaluate({ formula: newFrml }));
			//	Now delete the other copies
			let tbr = indices.filter(f => f !== i);
			for (let t of tbr) {
				delete a[t];
			}			
		}
*/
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
*	Creates the data for a new [Die] Object
*	@param		{string}	flavor		Descriptive type of "roll"
*	@param		{number}	number		Number of dice rolled
*	@param		{number}	faces 		Size of dice rolled
*	@param  	{number}	total		Sum total of all similar dice rolled
*	@returns  	{object}  				The data protion of a new [Die]
*/
function getNewDie(flavor, number, faces, total) {
	let result = {
		options: {
			flavor: flavor
		}, 
		number: parseInt(number), 
		faces: parseInt(faces), 
		results: [{ 
			result: total, 
			active: true 
		}], 
		_evaluated: true 					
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