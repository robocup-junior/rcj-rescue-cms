declare const competitionId:string,leagueId:string;
interface EditorScope extends angular.IScope {competition:DocumentCompetition;league:LeagueSummary;blocks:DocumentBlock[];notifications:DocumentNotice[];languages:{language:string;enable:boolean}[];maxLength:number|null;selectedTemplate:string|null;templates:string[];currentLang:string;displayLang:string;maps:NamedRecord[];videos:DocumentQuestion[];qBlocks:{title?:string;_id?:string}[];rounds:NamedRecord[];users:{username:string;competitions:{id:string;role:string[]}[]}[];teams:{code:string;name:string;_id:string}[];
 addBlock(number:number):void;moveBlock(origin:number,destination:number):void;removeBlock(number:number):void;addQuestion(block:number,number:number,type:string):void;moveQuestion(blockNo:number,origin:number,destination:number):void;removeQuestion(blockNo:number,number:number):void;addOption(blockNo:number,questionNo:number,i18nNo:number):void;moveOption(blockNo:number,questionNo:number,i18nNo:number,origin:number,destination:number):void;removeOption(blockNo:number,questionNo:number,i18nNo:number,number:number):void;addNotice(number:number):void;moveNotice(origin:number,destination:number):void;removeNotice(number:number):void;changeTemplate():void;go(path:string):void;save():void;preview():void;export():void;langContent(data:DocumentLocales,target:DocumentTextKey):{toString():string};teamCodePaste(event:JQuery.TriggeredEvent & {originalEvent:ClipboardEvent},target:{teamIds:string[]}):void;
}
// register the directive with your app module
var app = angular.module('FormEditor', ['ngTouch','ngAnimate', 'ui.bootstrap', 'pascalprecht.translate', 'ngCookies', 'color.picker', 'ngQuill', 'ngSanitize','ui.select']);

app.constant('NG_QUILL_CONFIG', {
    /*
     * @NOTE: this config/output is not localizable.
     */
    modules: {
      toolbar: [
        ['bold', 'italic', 'underline', 'strike'],        // toggled buttons
        ['blockquote', 'code-block'],

        [{ 'header': 1 }, { 'header': 2 }],               // custom button values
        [{ 'list': 'ordered' }, { 'list': 'bullet' }],
        [{ 'script': 'sub' }, { 'script': 'super' }],     // superscript/subscript
        [{ 'indent': '-1' }, { 'indent': '+1' }],         // outdent/indent
        [{ 'direction': 'rtl' }],                         // text direction

        [{ 'size': ['small', false, 'large', 'huge'] }],  // custom dropdown
        [{ 'header': [1, 2, 3, 4, 5, 6, false] }],

        [{ 'color': [] }, { 'background': [] }],          // dropdown with defaults from theme
        [{ 'font': [] }],
        [{ 'align': [] }],

        ['clean'],                                         // remove formatting button

        ['link', 'image', 'video']                         // link and image, video
      ],
      imageResize: {
      },
      imageDropAndPaste: {
      }
    },
    theme: 'snow',
    debug: 'warn',
    placeholder: '',
    readOnly: false,
    bounds: document.body,
    scrollContainer: null
  })

  app.config([
    'ngQuillConfigProvider',
    'NG_QUILL_CONFIG',

    function (ngQuillConfigProvider:{set(config:unknown):void}, NG_QUILL_CONFIG:unknown) {
      ngQuillConfigProvider.set(NG_QUILL_CONFIG)
    }
  ])

// function referenced by the drop target
app.controller('FormEditorController', ['$scope', '$uibModal', '$log', '$http', '$translate', '$sce', function ($scope: EditorScope, $uibModal: angular.ui.bootstrap.IModalService, $log: angular.ILogService, $http: angular.IHttpService, $translate: angular.translate.ITranslateService, $sce: angular.ISCEService) {

    const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000
    });

    let saved_mes:string|undefined;
    $translate('document.saved').then(function (val) {
        saved_mes = val;
    }, function (translationId) {
    // = translationId;
    });


    $translate('document.review_editor.import').then(function (val) {
        $("#select").fileinput({
            'showUpload': false,
            'showPreview': false,
            'showRemove': false,
            'showCancel': false,
            'msgPlaceholder': val,
            allowedFileExtensions: ['json'],
            msgValidationError: "ERROR"
        });
    }, function (translationId) {
        // = translationId;
    });

    const currentLang = $translate.proposedLanguage() || $translate.use();
    const availableLangs =  $translate.getAvailableLanguageKeys();

    $scope.currentLang = currentLang;
    $scope.displayLang = currentLang;

    $scope.langContent = function(data, target){
        if(data[target]) return data[target];
        data[target] = $sce.trustAsHtml(data.filter( function( value ) {
            return value.language == $scope.displayLang;        
        })[0][target]);

        return(data[target]!);
    }

    $http.get<DocumentCompetition>("/api/competitions/" + competitionId).then(function (response) {
        $scope.competition = response.data
    })

    $http.get<DocumentFormConfig>("/api/competitions/" + competitionId + "/documents/" + leagueId + "/review").then(function (response) {
        if(response.data.review) $scope.blocks = response.data.review || [];
        else $scope.blocks = []
        if(response.data.languages) $scope.languages = response.data.languages || [];
        else $scope.languages = []
        if($scope.languages == null || $scope.languages.length != availableLangs.length){
            $scope.languages = [];
            for(let l of availableLangs){
                $scope.languages.push({
                    'language': l,
                    'enable': true
                });
            }
        }
    })

    $http.get<LeagueSummary>("/api/competitions/leagues/"+leagueId).then(function (response) {
        $scope.league = response.data
        // The league's maps, by its id (as the map editors ask for them)
        $http.get<NamedRecord[]>("/api/competitions/" + competitionId + "/" + leagueId + "/maps").then(function (response) {
            $scope.maps = response.data
          })
    });

    $scope.videos = [];
    $http.get<DocumentFormConfig>("/api/competitions/" + competitionId + "/documents/" + leagueId).then(function (response) {
        // The league's form, none until it is written
        const blocks = response.data.blocks || [];
        if(response.data.languages) $scope.languages = response.data.languages || [];
        $scope.videos = [];
        for(let b of blocks){
            $scope.videos = $scope.videos.concat(b.questions.filter(q=>q.type=="movie"));
        }
        $scope.qBlocks = blocks.map((b) => {
            return {
                'title': b.i18n.find((bt) => bt.language == $scope.displayLang)!.title,
                '_id': b._id
            }
        })
    })

    $http.get<NamedRecord[]>("/api/competitions/" + competitionId +
            "/rounds").then(function (response) {
            $scope.rounds = response.data
    })

    $http.get<EditorScope["users"]>("/api/users").then(function (response) {
        $scope.users = response.data.filter((c) => c.competitions.some((cc) => cc.id == competitionId && cc.role.includes("INTERVIEW")))
    })

    $http.get<TeamSummary[]>(`/api/competitions/${competitionId}/${leagueId}/teams`).then(function (response) {
        $scope.teams = response.data.map((t) => {
            return {
                code: t.teamCode,
                name: `${t.teamCode} ${t.name}`,
                _id: t._id
            }
        })
    })

    $scope.blocks = [];
    $scope.addBlock = function (number){
        let i18n = [{
            language: currentLang,
            title: '',
        }];

        for(let l of availableLangs){
            if(l != currentLang){
                i18n.push({
                    language: l,
                    title: '',
                });
            }
        }

        let tmp = {
            i18n: i18n,
            color: '2980b9',
            weight: 0,
            questions: []
        };
        $scope.blocks.splice(number,0,tmp);
        $scope.save();
    }

    $scope.moveBlock = function (origin, destination) {
        let temp = $scope.blocks[destination];
        $scope.blocks[destination] = $scope.blocks[origin];
        $scope.blocks[origin] = temp;
        $scope.save();
    };

    $scope.removeBlock = function (number){
        $scope.blocks.splice(number,1);
        $scope.save();
    }

    $scope.addQuestion = function (block, number, type){

        let i18n = [{
            language: currentLang,
            question: '',
            detail: '',
            example: '',
            options: [{
                value: 'option0',
                text: ''
            }]
        }];

        for(let l of availableLangs){
            if(l != currentLang){
                i18n.push({
                    language: l,
                    question: '',
                    detail: '',
                    example: '',
                    options: [{
                        value: 'option0',
                        text: ''
                    }]
                });
            }
        }

        let tmp = {
            i18n: i18n,
            type: type,
            required: true,
            fileName: '',
            scale: {
                least: 1,
                most: 5
            }
        };
        $scope.blocks[block].questions.splice(number,0,tmp);
        $scope.save();
    }

    $scope.moveQuestion = function (blockNo, origin, destination) {
        let temp = $scope.blocks[blockNo].questions[destination];
        $scope.blocks[blockNo].questions[destination] = $scope.blocks[blockNo].questions[origin];
        $scope.blocks[blockNo].questions[origin] = temp;
        $scope.save();
    };

    $scope.removeQuestion = function (blockNo, number){
        $scope.blocks[blockNo].questions.splice(number,1);
        $scope.save();
    }

    $scope.addOption = function(blockNo, questionNo, i18nNo){
        let otmp = {
            value: 'option'+$scope.blocks[blockNo].questions[questionNo].i18n[i18nNo].options.length,
            text: ''
        };
        $scope.blocks[blockNo].questions[questionNo].i18n[i18nNo].options.push(otmp);
        $scope.save();
    }

    $scope.moveOption = function (blockNo, questionNo, i18nNo, origin, destination) {
        let temp = $scope.blocks[blockNo].questions[questionNo].i18n[i18nNo].options[destination].text;
        $scope.blocks[blockNo].questions[questionNo].i18n[i18nNo].options[destination].text = $scope.blocks[blockNo].questions[questionNo].i18n[i18nNo].options[origin].text;
        $scope.blocks[blockNo].questions[questionNo].i18n[i18nNo].options[origin].text = temp;
        $scope.save();
    };

    $scope.removeOption = function (blockNo, questionNo, i18nNo, number){
        $scope.blocks[blockNo].questions[questionNo].i18n[i18nNo].options.splice(number,1);
        $scope.save();
    }

    $scope.go = function (path) {
        window.location.href = path
    }



    $scope.save = function () {
        let data = {
            documents: {
                league: leagueId,
                review: $scope.blocks,
                languages: $scope.languages
            }
        }

        $http.put("/api/competitions/" + competitionId, data).then(function (response) {
            Toast.fire({
                type: 'success',
                title: saved_mes
            })
        }, function (response: BrowserHttpError) {
            Toast.fire({
                type: 'error',
                title: "Error: " + response.statusText,
                html: response.data.msg
            })
        });
    }

    function remove_id(data:unknown){
        if (!data || typeof data !== "object") return;
        const record=data as Record<string,unknown>;
        for (var key in data) {
            if(key =="_id") delete record[key];
            if(key == "$$hashKey") delete record[key];
            if (typeof record[key] === "object") {
                remove_id(record[key]);
            }
        }
    }

    $scope.selectedTemplate = null;
    $http.get<string[]>("/api/document/templates/reviewForm").then(function (response) {
        $scope.templates = response.data
    })

    $scope.changeTemplate = function(){
        if(!$scope.selectedTemplate) return;
        $http.get<DocumentFormConfig>(`/api/document/templates/reviewForm/${$scope.selectedTemplate}`).then(function (response) {
            $scope.blocks = response.data.review || [];
            $scope.languages = response.data.languages || [];
        })
    }

    $scope.export = function () {
        var data = {
            review: $scope.blocks,
            languages: $scope.languages
        };
        remove_id(data);

        var dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data))
        var downloadLink = document.createElement('a')
        document.body.appendChild(downloadLink);
        downloadLink.setAttribute("href", dataStr)
        downloadLink.setAttribute("download", $scope.competition.name + '-' + $scope.league.name + '.json')
        downloadLink.click()
        document.body.removeChild(downloadLink);
    }

    $scope.teamCodePaste = function(event, target) {
        event.preventDefault();
        let pastedData = event.originalEvent.clipboardData!.getData('text/plain');
        pastedData = pastedData.replace(/\s+/g,'');
        let teamCodes = pastedData.split(",");
        const newIds = teamCodes
            .map((code) => $scope.teams.find((t) => t.code == code))
            .filter((team):team is NonNullable<typeof team> => !!team)
            .map((team) => team._id);

        target.teamIds = [...new Set(target.teamIds.concat(newIds))];
    }

    // File APIに対応しているか確認
    if (window.File) {
        var select = document.getElementById('select')!;

        // ファイルが選択されたとき
        select.addEventListener('change', function (e) {
            // 選択されたファイルの情報を取得
            var fileData = (e.target as HTMLInputElement).files![0];

            var reader = new FileReader();
            // ファイル読み取りに失敗したとき
            reader.onerror = function () {
                alert('ファイル読み取りに失敗しました')
            }
            // ファイル読み取りに成功したとき
            reader.onload = function () {
                var data = JSON.parse(String(reader.result)) as DocumentFormConfig;
                $scope.blocks = data.review || [];
                $scope.languages = data.languages || [];
                console.log(data)
                $scope.$apply();
            }

            // ファイル読み取りを実行
            reader.readAsText(fileData);
        }, false);
    }

}]);

// Type-only file boundary; the asset builder retains classic-script globals.
export {};
