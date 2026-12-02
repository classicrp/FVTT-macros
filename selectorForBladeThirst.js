const _VERSION = '1.3.3';
const _HEAD = `Macro.selectorForBladeThirst(${_VERSION})`;
const _DEBUG = true;
const _VERBOSE = true;
if (_VERBOSE) console.log(_HEAD);

	if (action.tag === 'btstop' || action.tag === 'btchange') {
	//	Turn off any active "BladeThirst" buffs
		const actBuffs = await actor._itemTypes.buff
			.filter(b => (b.system.tags.includes('bladethirst') && b.system.active));
		for (const a of actBuffs) {
			await a.setFlag('ckl-roll-bonuses', 'target_weapon', []);
			await a.setActive(false);		// (!a.isActive);
		}
		await clearDictionary();
		return;
	} else {
		await clearDictionary();
        console.warn(_HEAD, action.tag);
	}

	//	CLASS DATA
	let maxcost = 0;
	const level = await hasArchetype(actor, "bard", "arcane duelist");
	if (level) {
		maxcost = 1 + Math.floor((level - 6) / 3);
//		await item.setItemDictionaryFlag("maxBonus", maxcost);
		await foundry.utils.setProperty(item, "system.flags.dictionary.maxBonus", maxcost);
	} else {
		return;
	}
	if (_VERBOSE) console.log("maxcost:", maxcost);

	//	WEAPON DATA
	const weapTypes = ["rwak", "mwak", "twak", "save"];
	let skip = true;
//	const lastweap = await item.getItemDictionaryFlag('weapon');
	const lastweap = await foundry.utils.getProperty(item, "system.flags.dictionary.weapon")
	let weaps = await deepClone(actor._itemTypes.weapon
		.filter(f => f.system.actions.length !== 0))
		.sort(function(a, b){
			let x = a.name.toLowerCase();
			let y = b.name.toLowerCase();
			return (x < y) ? -1 : (x > y) ? 1 : 0;
		});

	if (_VERBOSE) console.log('weaps:', weaps);
	if (_DEBUG) debugger;
	let fWeap = Array();
	for (const w of weaps) {
		let o = createWeaponObject();
		if (w.actions.size !== 0) {
			o.id = w._id;
			o.name = w.name;
			skip = true;
			for (let i=0; i < w.system.actions.length; i++) {
				if (weapTypes.includes(w.system.actions[i].actionType)) {
					if (o.type === []) {
						o.type.push(w.system.actions[i].actionType);
					} else {
						if (!o.type.includes(w.system.actions[i].actionType)) {
							//  only want one copy of each
							o.type.push(w.system.actions[i].actionType);
						};
					};
					skip = skip && false;
				} else {
					skip = skip && true;
				};
			};
		} else {
			//  no attack actions present, skip this one
			skip = true;
		}
		if (!skip) {
			fWeap.push(o);
		}
	}
	if (_VERBOSE) console.log("Weapon Select Array:", fWeap);

	if (_DEBUG) debugger
	//	BUFF DATA
	const buffs = deepClone(actor._itemTypes.buff
		.filter(b => (b.system.tags.includes('bladethirst') && b.system.level <= maxcost)))
		.sort(function(a, b){
			let x = a.name.toLowerCase();
			let y = b.name.toLowerCase();
			return (x < y) ? -1 : (x > y) ? 1 : 0;
		});

	let fBuff = Array(), wBuff = Array();
	for (const b of buffs) {
		let o = createBuffObject();
		//  debugger;
		o.id = b._id;
		o.name = b.name.replace(' (bladethirst)', '');
		o.feature = b.system.tags[0];
		o.cost = b.system.level;
		let fltrd = b.system.tags
			.filter(t => t.toLowerCase() !== 'bladethirst' && t.toString().length !== 1);
		for (let f of fltrd) {
			o.type.push(f);
		}
		fBuff.push(o);
	};

	if (_VERBOSE) console.log("Buff Select Array:", fBuff);
	wBuff = await deepClone(fBuff);
	if (_DEBUG) debugger

	//	HTML BUILDING
	let dHtml = "";
	/*
		<dTop> should be a numeric display only, not an input field
	*/
	const dTop = `
		<div class="form-group">
			<label for="dialog-inert-label">Max Cost</label>
			<div class="form-fields" inert>
				<div name="maxcost" rootId="dialog-inert-label">${maxcost}</div>
			</div>
		</div>`;
	/*	
		A selection of <wGrp> should refine the list in <bGrp> to only 
		include options that share the same attack ".type" { mwak, rwak, 
		twak }
	*/
	let wGrp = `
		<div class="form-group">
			<label for="dialog-select-weapon">Weapon Select</label>
			<div class="form-fields">
				<select name="weaponSelect" rootId="dialog-select-weapon">
					${fWeap.reduce((acc,e)=>{
						return acc+=`<option value="${e.id}">${e.name}</option>\n`;
					},``)}
				</select>
			</div>
		</div>`;
	/*	
		Possible multiple selections could exist for <bGrp> as the total
		cost of the options must be no more than the limit displayed in
		<dTop> and set by "maxcost".
	*/
	let bGrp = `
		<div class="form-group">
			<label for="dialog-multi-buff">Options Select</label>
			<div class="form-fields">
				<multi-select name="buffSelect" rootId="dialog-multi-buff">
					${fBuff.reduce((acc,e)=>{
						if(e.cost <= maxcost) return acc+=`<option value="${e.id}">${e.name}</option>\n`;
						return acc;
					},``)}
				</multi-select>
			</div>
		</div>`;
	dHtml = dTop + wGrp + bGrp;
	// debugger

	//	LAUNCH DIALOG
	const response = await foundry.applications.api.Dialog.input({
		window: {title: `${actor.name}'s Bladethirst Selector`},
		content: dHtml,
		buttons: [
			{
				icon: 'fas fa-check',
				label: 'Accept',
				action: 'ok',
				callback: (event,button,dialog) =>
					new foundry.applications.ux.FormDataExtended(button.form).object
			},
			{
				icon: 'fas fa-times',
				label: 'Cancel',
				action: "cancel",
				callback: (event,button,dialog) => console.log("cancelled"),
				default: true
			}
		],
		render: onRender,
		// close: (...args) => console.log(args, "This always is logged no matter which option is chosen"),
		modal: false, // if true user cannot click on anything outside the dialog window.
		id: "bladethirst-application-dialog", // name as you want just make it unique and no spaces! needed for CSS selecting if you add a <style> </style> to the content.
		classes: [], // as with id.
		position: {
			width: "500", // default "auto" and cant go narrower than 200 or wider than the screen width
			height: "auto" // default "auto", cant go narrower than the header height or longer than the screen height - hotbar height.
			// top: 100, // location on screen where the top of the dialog sits, default is in the center of the screen
			// left: 100 // location on screen where the left of the dialog sits, default is in the center of the screen
		}
	});

	//	RESPONSE TO INPUTS
	//	now do something with it!
	//debugger
	//console.log(response);
	if (response === 'cancel' || foundry.utils.isEmpty(response)) {
		shared.reject = true;
		return;
	} 
	//debugger
	let weapon = Array();
	let msg = String();
	shared.chatAttacks[0].effectNotesHTML = await msg;
	if (typeof shared.__nasPendingAttackFootnotes !== 'undefined') {
		const pauseTime = 750;
		await new Promise(r => setTimeout(r, pauseTime));
	}
	if (_DEBUG) debugger

	await weapon.push(response.weaponSelect);
	//await item.setItemDictionaryFlag('weapon', response.weaponSelect);
	await foundry.utils.setProperty(item, "system.flags.dictionary.weapon", response.weaponSelect);
	
	const buffSelect = response.buffSelect;
	const numBuffs = buffSelect.length;
	for (let i = 0; i < numBuffs; i++) {
		//await item.setItemDictionaryFlag(`buff${i+1}`, buffSelect[i]);
		let attr = `system.flags.dictionary.buff${i+1}`;
		await foundry.utils.setProperty(item, attr, buffSelect[i]);

		activated = await actor.items.get(buffSelect[i]);
		//	have to bind the correct weapon now
		await foundry.utils.setProperty(activated, 'ckl-roll-bonuses.target_weapon', weapon)
//		await activated.setFlag('ckl-roll-bonuses', 'target_weapon', weapon);
		
		//await activated.update({ ['flags[ckl-roll-bonuses].target_weapon']: weaponSelect});
		await activated.setActive(true);
		//await activated.update({ ['system.active']: true });
	}
return

function clearDictionary() {
	if (_DEBUG) debugger
	let dict = Object.keys(foundry.utils.getProperty(item, "system.flags.dictionary"));
	for (let d of dict) {
		if (d === "maxBonus") continue;
		foundry.utils.deleteProperty(item, `system.flags.dictionary.${d}`);
	}
//    item.update({ ['system.flags.dictionary']: [] });  
	shared.chatMessage = false;
	return
}

function onRender(_event, app){
	if (_DEBUG) debugger
	if (typeof item === 'undefined') return;
	const html = app.element;
	const multi = html.querySelector("multi-select[name=buffSelect]")
	multi.addEventListener("change", () => {
		if (_DEBUG) debugger
		const values = multi.value;
		const cost = values.reduce((acc,e)=> fBuff.find(i=> e.includes(i.id)).cost + acc, 0);
		const newMax = maxcost - cost;
		const inner = fBuff.reduce((acc,e)=>{
			if (e.cost <= newMax) return acc+=`<option value="${e.id}">${e.name}</option>\n`;
			return acc;
		},`<option value=""></option>`);
		multi.querySelector("select").innerHTML = inner;
	});
	const single = html.querySelector("select[name=weaponSelect]")
	single.addEventListener("change", () => {
		if (_DEBUG) debugger
		// now the sneaky bit.  change contents of multi-select from a change in the single-select.
		const sValue = single.value;
		const sType = fWeap.find(i=> i.id === sValue).type;	
		// filter full list of buffs based on weapon select
		fBuff = wBuff.filter(f => f.type.includes(sType.toString()));
		// rebuild the needed html
 		const inner = fBuff.reduce((acc,e)=>{
			if (e.type.includes(sType.toString())) return acc+=`<option value="${e.id}">${e.name}</option>\n`;
			return acc;
		},`<option value=""></option>`);
		// set the multi-select to the filtered buffs
		multi.querySelector("select").innerHTML = inner;
	});
	return
}

function hasArchetype(actor, c, a) {
//debugger
	let rslt = -1;
	const clss = deepClone(actor.items
        .filter(f => f.system.subType === "base")
        .concat(actor.items
            .filter(f => f.system.subType === ("template" || "misc") 
                && f.system.associations.classes !== [])));
	if (_VERBOSE) console.log('list of classes and templates:', clss);
	rslt = clss.findIndex(f => f.system.subType === "base" 
        && f.name.toLowerCase().includes(c));
	const mCl = clss.at(rslt).system.level;
	rslt = clss.find( f => f.system.subType === ("template" || "misc") 
        && f.name.toLowerCase().includes(a));
	if (typeof rslt === "undefined") {
		return ui.notifications.warn(`Could not find a ${c.titleCase()} (${a.titleCase()}`);
    }
	return mCl;	
}

function createWeaponObject() {
//	returns a simple data object
	return {
		id: String(),
		name: String(),
		type: Array()
	};
}

function createBuffObject() {
//	returns a simple data object
	return {
		id: String(),
		name: String(),
		feature: String(),
		cost: Number(),
		type: Array()
	};
}